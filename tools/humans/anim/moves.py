"""Marco's movements, one recipe each, written into a pack the game loads for him alone.
    moves.py BODY.glb MOCAP_DIR OUT.glb [--only name,name] [--sheet DIR]      (MOCAP_DIR: the CMU captures as .bvh)
What the names mean is in docs/CHARACTERS.md. Captures: CMU Graphics Lab Motion Capture Database (free for all uses). Everything else here is written by hand."""
import sys, os, json, argparse
import manner
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from manner import *
A = argparse.ArgumentParser(); A.add_argument('body'); A.add_argument('mocap'); A.add_argument('out'); A.add_argument('--only'); A.add_argument('--sheet'); A = A.parse_args() if __name__ == '__main__' else None
MOVES = {} # name: (function, facts)
def move(name, **facts):
    def f(fn): MOVES[name] = (fn, facts); return fn
    return f
class Made: # a finished movement: turns per bone, hips, and what the game needs to know about it
    def __init__(s, clip, **facts): s.clip, s.facts = clip, facts
_take = {}
def take(n, a=None, b=None, **k):
    """Seconds a..b of a capture, on him."""
    if n not in _take: _take[n] = Bvh(os.path.join(DIR, n + '.bvh'))
    m = _take[n]; return fit(m, MAN, int((a or 0) * m.hz), int(b * m.hz) if b else None, **k)
def warp(c, t):
    """The clip read at times t (frames, may be between)."""
    t = np.clip(t, 0, len(c) - 1.001); i = np.floor(t).astype(int); f = t - i; q = to_q(c.local()); o = slerp(q[i], q[i + 1], np.repeat(f[:, None], q.shape[1], 1)); return Clip(c.man, np.zeros((len(t), q.shape[1], 3, 3)), c.hips[i] * (1 - f)[:, None] + c.hips[i + 1] * f[:, None], c.hz).from_local(quat(o))
def speed(c, k): return warp(c, np.arange(0, len(c) - 1, k))
def spot(c):
    """On the spot: his way over the ground taken out and given back as (n x 2) metres (x, z)."""
    r = c.hips[:, [0, 2]].copy(); r = smooth(r, c.hz * .06, axis=0, mode='nearest') - 0; r -= r[0]; c.hips[:, [0, 2]] -= r; return r
def ends(c, a=None, b=None, n=12):
    """The first and last frames led out of pose a and into pose b (Clips; their first frame)."""
    q = to_q(c.local()); h = c.hips.copy()
    for p, s in ((a, 1), (b, -1)):
        if p is None: continue
        g = to_q(p.local())[:1]
        for i in range(min(n, len(c))): u = 1 - i / n; u = u * u * (3 - 2 * u); f = i if s > 0 else len(c) - 1 - i; q[f] = slerp(q[f:f + 1], g, np.full((1, q.shape[1]), u))[0]; h[f] = h[f] * (1 - u) + (p.hips[0] * [1, 1, 1]) * u
    return Clip(c.man, np.zeros_like(c.R), h, c.hz).from_local(quat(q))
def stand(c): """feet kept where they are while the rest is changed"""; return feet_of(c)
def settle(c, ft): legs(c, ft); return c
def cycle(c, a, b, n=None):
    l = loop(c, a, b); return resample(l, n or len(l))

# ---- getting about
@move('walk', loop=True)
def walk():
    """Shoulders back, wide and slow above, natural long strides below: the strong man's top on two ordinary walkers' legs."""
    strong = loop(take('137_42'), 207, 317); a, b = loop(take('07_01'), 28, 93), loop(take('35_01'), 72, 140); n = 68; S, a, b = (resample(x, n) for x in (strong, a, b)); w = mix(a, b, weights(MAN, .5, .5, .5, .5, .5), .5); v = (a.v + b.v) / 2 * 1.0; ft = feet_of(w)
    c = mix(w, S, weights(MAN, 0, .4, .85, .7, .9)); c.hips[:, 0] = w.hips[:, 0] * .3 + S.hips[:, 0] * .8; ft['L'][:, 0] += .024; ft['R'][:, 0] -= .024; settle(c, ft); amp(c, 'Spine2', 'Y', 1.25); carry(c, head=1.5, chest=-1.5, still=.75, out=4, wrist=.45, back=3, turn_head=.25, bend=6); toes(c, 5); return Made(c, v=v)
@move('stroll', loop=True)
def stroll():
    c = resample(loop(take('137_42'), 207, 317), 96); ft = feet_of(c); carry(c, head=2, chest=-1, still=.7, out=3, wrist=.45, back=3, turn_head=.3, bend=5); return Made(c, v=c.v)
def runner(name, a, b, long=1., **k):
    """Strike to strike of a run. long: strides this much longer (the feet reach further ahead and behind)."""
    l = loop(take(name), a, b); l = resample(l, len(l)); v = l.v
    if long != 1: ft = feet_of(l); [ft[S].__setitem__((slice(None), 2), ft[S][:, 2] * long) for S in 'LR']; l.hips[:, 1] -= .012; legs(l, ft)
    carry(l, **k); return Made(l, v=v * long)
@move('run', loop=True)
def run(): return runner('16_36', 40, 87, 1.06, head=2, still=.7, out=3, wrist=.35, back=2, turn_head=.35)
@move('sprint', loop=True)
def sprint(): return runner('127_06', 32, 70, 1.2, head=4, still=.6, out=1, wrist=.3, turn_head=.4)
def amp(c, bone, axis, k):
    """A bone's own swing about an axis made k times as large."""
    i = c.man.at[bone]; L = c.local(); q = to_q(L[:, i]); j = 'XYZ'.index(axis); a = np.degrees(2 * np.arctan2(q[:, j], q[:, 3])); a = (a + 180) % 360 - 180; return add_local(c, bone, axis, (a - a.mean()) * (k - 1))
def toes(c, deg):
    """Feet turned out a little (a man taking up room)."""
    for S, k in (('L', 1), ('R', -1)): i = c.man.at[S + '_Foot']; L = c.local(); W = rot('Y', np.full(len(c), np.radians(deg * k))); L[:, i] = np.swapaxes(c.R[:, c.man.par[i]], -1, -2) @ W @ c.R[:, i]; c.from_local(L)
    return c
# ---- standing
def still_loop(c, blend=.6):
    """A stretch of standing about as a loop: its last part led into what came before its start."""
    k = int(blend * c.hz); a, b = k, len(c); return pinned(loop0(c, a, b, k))
def loop0(c, a, b, k):
    q = to_q(c.local()); o = q[a:b].copy(); h = c.hips[a:b].copy(); n = b - a
    for i in range(k): u = (i + 1) / (k + 1); u = u * u * (3 - 2 * u); f = n - k + i; o[f] = slerp(o[f], q[a - k + i], np.full(q.shape[1], u)); h[f] = h[f] * (1 - u) + c.hips[a - k + i] * u
    h[:, [0, 2]] -= h[:, [0, 2]].mean(0); return Clip(c.man, np.zeros((n,) + c.R.shape[1:]), h, c.hz).from_local(quat(o))
def pinned(c, wide=.0):
    """Feet that never leave the spot they're on (for a man standing)."""
    ft = feet_of(c); L = c.local()
    for S, k in (('L', 1), ('R', -1)): ft[S][:] = np.median(ft[S], 0) + [wide * k, 0, 0]
    legs(c, ft)
    for S in 'LR': # and flat on it
        i, j = c.man.at[S + '_Foot'], c.man.at[S + '_Toe0']; f = np.median(c.R[:, i] @ np.array([0, 0, 1.]), 0); y = np.arctan2(f[0], f[2]); c.R[:, i] = rot('Y', np.array([y]))[0]; c.R[:, j] = c.R[:, i]
    c.from_local(c.local()); low = MAN.ankle; ft = feet_of(c)
    for S in 'LR': ft[S][:, 1] = low
    return legs(c, ft)
def straighten(c, face=None):
    """Turned so that he faces straight ahead on average."""
    y = np.radians(-(yaw(c, 'Pelvis') * .5 + yaw(c, 'Spine2') * .5).mean() + (face or 0)); T = rot('Y', np.array([y]))[0]; c.R = T @ c.R; c.hips = c.hips @ T.T; return c
def idler(name, a, b, wide=.02, **k):
    c = straighten(take(name, a, b)); c = still_loop(c); ft = feet_of(c); mid = (ft['L'] + ft['R']).mean(0) / 2; go = (mid[2] + .055) - c.hips[:, 2].mean(); c.hips[:, 2] += go; pinned(c, wide); print('  hips moved', round(float(go), 3)); o = dict(head=2, still=.35, chest=-1, out=3, wrist=.45, back=3, turn_head=.5, bend=6); o.update(k); carry(c, **o); return Made(c)
@move('idle', loop=True)
def idle(): return idler('137_41', 3.0, 9.0)
@move('idle2', loop=True)
def idle2(): return idler('137_41', 19.4, 24.0)
@move('idle3', loop=True)
def idle3(): return idler('137_41', 26.9, 30.7)
@move('idle4', loop=True)
def idle4(): return idler('139_02', .7, 7.6, wide=.035, head=1, chest=-1, back=5)
_calm = None
def calm():
    """How he stands when nothing is happening: one frame. What the hand-written movements start from and come back to."""
    global _calm
    if _calm is None: _calm = idle().clip.cut(30, 31); clear(_calm)
    return Clip(MAN, _calm.R.copy(), _calm.hips.copy(), 60)
# ---- off the ground
def flight(c, a, b):
    """Frames a (off the ground) to b (down again): the arc of the jump taken out, the game's own does that. Returns how high it was."""
    y = c.hips[:, 1]; t = np.arange(len(c)); s = np.clip((t - a) / (b - a), 0, 1); up = (y[a:b] - np.interp(np.arange(a, b), [a, b], [y[a], y[b]])).max(); y -= 4 * up * s * (1 - s); return up
def pace(c, marks):
    """Played by the clock: marks are (frame of the clip, seconds), in order."""
    f, t = np.array(marks, float).T; n = int(round(t[-1] * c.hz)) + 1; return warp(c, PchipInterpolator(t, f)(np.arange(n) / c.hz))
AIR = .693 # seconds the game's jump lasts (5.2 m/s up, 15 m/s2 down)
@move('jump')
def jump():
    c = straighten(take('16_03', .95, 2.95)); f = lambda s: (s - .95) * 60; P = c.P; low = np.minimum(P[:, MAN.at['L_Toe0'], 1], P[:, MAN.at['R_Toe0'], 1]); air = np.where(low > MAN.rest[MAN.at['L_Toe0'], 1] + .05)[0]; a, b = air[0], air[-1] + 1; print('  off', a, 'down', b); c = pace(c, [(0, 0), (a - 14, .08), (a, .2), (b, .2 + AIR), (b + 16, .2 + AIR + .26), (len(c) - 2, .2 + AIR + .75)]); spot(c); flight(c, 12, int((.2 + AIR) * 60)); carry(c, head=4, still=.4, out=3, wrist=.4); return Made(ends(c, calm(), calm(), 9), up=.2, down=.2 + AIR)
@move('runjump')
def runjump():
    c = take('127_27', .36, 1.5); f = lambda s: (s - .36) * 60; c = pace(c, [(f(.42), 0), (f(.60), .13), (f(1.06), .13 + AIR), (f(1.42), .13 + AIR + .34)]); spot(c); flight(c, 8, int((.13 + AIR) * 60)); carry(c, head=4, still=.5, out=2, wrist=.35, turn_head=.5); return Made(c, up=.13, down=.13 + AIR)
@move('roll')
def roll():
    c = take('127_23', .24, 2.05); way = spot(c); low_ok(c); fingers(c, 'L', 'relaxed'); fingers(c, 'R', 'relaxed'); return Made(c, way=np.round(way[::2, 1], 3), raw=True)
def low_ok(c):
    """No part of him under the floor."""
    P = c.P; r = {n: .05 for n in ('L_Hand', 'R_Hand', 'L_Forearm', 'R_Forearm')}; r.update({'Head': .06, 'Neck': .09, 'Spine2': .13, 'Spine1': .12, 'Spine': .12, 'Pelvis': .13, 'L_UpperArm': .07, 'R_UpperArm': .07, 'L_Calf': .065, 'R_Calf': .065, 'L_Foot': .06, 'R_Foot': .06}); d = np.max([v - P[:, MAN.at[k], 1] for k, v in r.items()], 0); c.hips[:, 1] += smooth(np.maximum(d, 0), 3); return c
@move('runstop')
def runstop(): c = take('16_57', .30, 1.75); way = spot(c); carry(c, head=3, still=.5, out=3, wrist=.4, turn_head=.4); return Made(ends(c, None, calm(), 16), way=np.round(way[::2, 1], 3))
@move('runstart')
def runstart(): c = take('104_54', .60, 1.78); way = spot(c); carry(c, head=4, still=.5, out=2, wrist=.4, turn_head=.4); return Made(ends(c, calm(), None, 8), way=np.round(way[::2, 1], 3))
def over(c, way, y, H, D):
    """Goes over a bar H high and D deep: finds where it has to stand for him to clear it best (metres from where he starts), then lifts whatever foot would still touch it."""
    from scipy.ndimage import maximum_filter1d; z = way[:, 1]; best = None
    def low(at): # how far each foot and shin is into it, per frame
        P = c.P; o = {}
        for S in 'LR':
            a, t, k = (P[:, c.man.at[f'{S}_{x}']] + np.c_[0 * z, y * H, z] for x in ('Foot', 'Toe0', 'Calf')); f = c.R[:, c.man.at[f'{S}_Foot']] @ np.array([0, 0, 1.]); pts = [(a, .075), (a - f * .06, .07), (t + f * .07, .045), (t, .055), (a * .6 + k * .4, .07)]; d = np.zeros(len(c))
            for p, r_ in pts: near = np.clip((D / 2 + .10 - np.abs(p[:, 2] - at)) / .06, 0, 1); d = np.maximum(d, np.where(near > 0, H + r_ + .02 - p[:, 1], 0) * near)
            o[S] = np.maximum(d, 0)
        return o
    for at in np.arange(.5, z[-1] - .4, .02):
        d = low(at); e = max(d['L'].max(), d['R'].max()); best = min(best or (9, 0), (e, at))
    for _ in range(5):
        d = low(best[1]); ft = feet_of(c)
        for S in 'LR': ft[S][:, 1] += smooth(maximum_filter1d(d[S], 7), 2.5)
        legs(c, ft)
    d = low(best[1]); print('  over at', round(float(best[1]), 2), 'feet in it by', round(float(best[0]), 3), 'now', round(float(max(d['L'].max(), d['R'].max())), 3)); return round(float(best[1]), 2)
@move('vault')
def vault():
    """Over something waist high at a run: a foot off, the left hand down on it as he goes over, both feet down beyond."""
    c = take('127_25', .42, 1.42); way = spot(c); H = .85; t = np.arange(len(c)) / 60; y = np.interp(t, [0, .10, .22, .34, .46, .60, .72, 1], [0, .0, .42, .93, 1.02, .62, .0, 0]); y = smooth(y, 3); c.hips[:, 1] -= y * H; carry(c, head=6, still=.4, out=2, wrist=.4, turn_head=.4); add_local(c, 'Pelvis', 'Z', 14 * np.exp(-((t - .38) / .16) ** 2)); at = over(c, way, y, 1.0, .30); return Made(c, over=at, way=np.round(np.c_[way[::2, 1] / way[-1, 1], y[::2]], 3), hand=[['L', .24, .52]], go=round(float(way[-1, 1]), 2), raw=True)
@move('hop')
def hop():
    """Over something knee high without slowing down."""
    c = take('127_33', .62, 1.62); way = spot(c); t = np.arange(len(c)) / 60; y = smooth(np.interp(t, [0, .06, .24, .62, .82, 1], [0, 0, .85, 1, .1, 0]), 4); c.hips[:, 1] -= y * .32; carry(c, head=5, still=.4, out=2, wrist=.35, turn_head=.4); at = over(c, way, y, .6, .36); return Made(c, over=at, way=np.round(np.c_[way[::2, 1] / way[-1, 1], y[::2]], 3), go=round(float(way[-1, 1]), 2))
def pack(made, out):
    """A .glb of animations only: the joints' names, a track each, quaternions in 16 bits; what the game wants to know goes in the scene's extras."""
    import struct; N = [n for n in MAN.names if MAN.names.index(n) == 0 or True]; bones = [i for i, n in enumerate(MAN.names) if not is_help(n)]; buf = bytearray(); acc, view, anim, facts = [], [], [], {}
    def put(a, typ, comp, norm=False, mm=False):
        while len(buf) % 4: buf.append(0)
        view.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': a.nbytes}); buf.extend(a.tobytes()); d = {'bufferView': len(view) - 1, 'componentType': comp, 'count': len(a), 'type': typ}
        if norm: d['normalized'] = True
        if mm: d['min'], d['max'] = [float(a.min())], [float(a.max())]
        acc.append(d); return len(acc) - 1
    nodes = [{'name': ('' if MAN.names[i].startswith(('Left', 'Right', 'Eye')) else 'Bip01 ') + (MAN.names[i] if MAN.names[i].startswith(('Left', 'Right', 'Eye')) else MAN.names[i].replace('_', ' '))} for i in bones]
    for name, m in made.items():
        c, F = m.clip, dict(m.facts); n = len(c); q = even(to_q(c.local())); keep30 = np.arange(0, n, 2) if not F.get('loop') else np.arange(0, n + 1, 2); keep30 = np.append(keep30, n - 1) if not F.get('loop') and keep30[-1] != n - 1 else keep30
        if F.get('loop') and keep30[-1] != n: keep30 = np.append(keep30, n)
        t = keep30 / c.hz; idx = keep30 % n; S, C = [], []; only = F.pop('bones', None)
        def track(j, path, v, tol):
            k = thin(t, v, tol); a = put(np.float32(t[k]), 'SCALAR', 5126, mm=True); w = put(np.int16(np.round(v[k] * 32767)), 'VEC4', 5122, True) if path == 'rotation' else put(np.float32(v[k]), 'VEC3', 5126); S.append({'input': a, 'output': w}); C.append({'sampler': len(S) - 1, 'target': {'node': j, 'path': path}})
        for j, i in enumerate(bones):
            if only is not None and MAN.names[i] not in only: continue
            v = q[idx, i]; v = even(v); track(j, 'rotation', v, .0012)
            if i == 0: track(j, 'translation', c.hips[idx], .0012)
        anim.append({'name': name, 'samplers': S, 'channels': C}); F['s'] = round(float(t[-1]), 4); facts[name] = F
    J = {'asset': {'version': '2.0', 'generator': 'tools/humans/anim/moves.py'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes))), 'extras': {'moves': facts}}], 'nodes': nodes, 'animations': anim, 'accessors': acc, 'bufferViews': view, 'buffers': [{'byteLength': len(buf)}]}
    js = json.dumps(J, separators=(',', ':'), default=lambda o: o.tolist() if hasattr(o, 'tolist') else float(o)).encode(); js += b' ' * (-len(js) % 4); buf.extend(b'\0' * (-len(buf) % 4)); open(out, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)); return facts
def thin(t, v, tol):
    """The keys a curve needs so that no other is further than tol from the line between them."""
    keep = [0]; n = len(t)
    while keep[-1] < n - 1:
        a = keep[-1]; b = a + 1; step = 1
        while b + 1 <= n - 1:
            j = np.arange(a + 1, b + 1); f = ((t[j] - t[a]) / (t[b + 1] - t[a]))[:, None]
            if np.abs(v[a] + (v[b + 1] - v[a]) * f - v[j]).max() > tol: break
            b += 1
        keep.append(b)
    return np.array(keep)
def is_help(n): import re; return bool(re.fullmatch(r'[LR]_(Sh|Up0|Up1|El|Fo0|Fo1|Fo2|Wr|Hi|Th0|Th1|Kn|An)', n))
def one(n):
    f, facts = MOVES[n]; m = f(); m.facts = {**facts, **m.facts}
    if not m.facts.pop('raw', False): m.facts['deep'] = round(1000 * clear(m.clip, wrap=bool(m.facts.get('loop')), sides=m.facts.pop('clear', 'LR')))
    if not facts.get('layer'):
        n_ = len(m.clip); free = {S: np.ones(n_) for S in 'LR'}
        for S, t0, t1 in m.facts.get('hand', []): t = np.arange(n_) / m.clip.hz; free[S] = np.minimum(free[S], np.clip(np.maximum(t0 - .08 - t, t - t1 - .02) / .12, 0, 1))
        m.facts['deep'] = round(1000 * manner.keep_out(m.clip, free=free, wrap=bool(m.facts.get('loop')), rounds=9))
    print(n, f'{len(m.clip) / m.clip.hz:.2f} s', {k: v for k, v in m.facts.items() if k not in ('way', 'bones', 'add', 'layer', 'face')}, flush=True); return m
def build(only=None):
    from concurrent.futures import ProcessPoolExecutor; import multiprocessing; calm(); L = [n for n in MOVES if not only or n in only]
    with ProcessPoolExecutor(4, mp_context=multiprocessing.get_context('fork')) as ex: return dict(zip(L, ex.map(one, L)))
def setup(body, mocap): global MAN, DIR; MAN, DIR = Man(body), mocap; manner.BODY = body; return MAN
if __name__ == '__main__':
    import moves as M # (so that recipes in other files and this one share a table)
    M.setup(os.path.abspath(A.body), A.mocap); import acts; done = M.build(A.only.split(',') if A.only else None); facts = M.pack(done, A.out); print('clips', len(done), f'{sum(f["s"] for f in facts.values()):.0f} s', os.path.getsize(A.out) // 1024, 'KB')
    if A.sheet:
        import sheet; sheet.sheets(os.path.abspath(A.body), done, A.sheet)
