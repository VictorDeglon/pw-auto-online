"""Draws what play.mjs wrote down.   python show.py IN.bin OUT.mp4|OUT.jpg [--eye x,y,z] [--at x,y,z] [--fov 28] [--size 720x900] [--follow] [--fps 30] [--slow 1] [--from mark] [--sheet 8] [--views front,side]
--follow: the camera goes along with the first person. --slow 4: every frame shown four times, in between ones worked out. --sheet n: n pictures over the whole of it in one."""
import argparse, json, os, struct, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from draw import *
class Take:
    def __init__(s, path):
        s.path = path; b = open(path, 'rb').read(); n, = struct.unpack('<I', b[:4]); s.h = json.loads(b[4:4 + n]); a = np.frombuffer(b[4 + n:], np.float32) if (4 + n) % 4 == 0 else np.frombuffer(b[4 + n:], np.float32); s.n = s.h['frames']; s.a = a.reshape(s.n, -1); s.off = np.r_[0, np.cumsum(s.h['sizes'])]; s.b = [Body(p['file']) for p in s.h['people']]; s.at = [np.array([B.at.get(x, 0) for x in p['bones']]) for B, p in zip(s.b, s.h['people'])]
    def frame(s, f):
        """f may lie between two."""
        i = int(np.clip(np.floor(f), 0, s.n - 1)); j = min(i + 1, s.n - 1); a = s.a[i] + (s.a[j] - s.a[i]) * (f - i) if f > i else s.a[i]; o = []; k = 0; get = lambda k: a[s.off[k]:s.off[k + 1]]
        for B, p, at in zip(s.b, s.h['people'], s.at):
            M = B.rest.copy(); m = get(k).reshape(-1, 3, 4); M[at, :3] = m; mo = dict(zip(p['face'], get(k + 1))); k += 2; c = None
            if p['coat']: c = (get(k).reshape(-1, 3), get(k + 1).reshape(-1, 3)); k += 2
            o.append((B, M, mo, c))
        return o
    def props(s, f):
        """The things about them, where they are then: draw.py's extra meshes."""
        n = s.h.get('props') or []
        if not n: return []
        if not hasattr(s, 'pr'):
            a = np.fromfile(s.path + '.props', np.float32); s.pr = []; k = 0
            for c in n: s.pr.append([a[k + i * c * 3:k + (i + 1) * c * 3].reshape(-1, 3) for i in range(3)]); k += 9 * c
        i = int(np.clip(np.floor(f), 0, s.n - 1)); j = min(i + 1, s.n - 1); L = s.off[-2]; q = (s.a[i, L:] + (s.a[j, L:] - s.a[i, L:]) * (f - i)).reshape(-1, 13); o = []
        for (P, N, C), m in zip(s.pr, q):
            if m[12] < .5: continue
            m = m[:12].reshape(3, 4); o.append((P @ m[:, :3].T + m[:, 3], N @ m[:, :3].T, np.arange(len(P)).reshape(-1, 3), C))
        return o
    def bone(s, name, who=0): i = s.h['people'][who]['bones'].index(name); k = sum((4 if p['coat'] else 2) for p in s.h['people'][:who]); return s.a[:, s.off[k]:s.off[k + 1]].reshape(s.n, -1, 3, 4)[:, i]
V3 = lambda t: np.array([float(x) for x in t.split(',')])
VIEWS = dict(front=[0, .25, 4.3], side=[4.3, .25, 0], back=[0, .35, -4.3], quarter=[2.6, .4, 3.4], left=[-4.3, .25, 0], rear=[-2.6, .5, -3.4])
if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('src'); p.add_argument('out'); p.add_argument('--eye', type=V3); p.add_argument('--at', type=V3); p.add_argument('--fov', type=float, default=27); p.add_argument('--size', default='540x720'); p.add_argument('--follow', action='store_true'); p.add_argument('--fps', type=float, default=30); p.add_argument('--slow', type=float, default=1); p.add_argument('--sheet', type=int, default=0); p.add_argument('--views', default='quarter'); p.add_argument('--span', default=''); p.add_argument('--ss', type=int, default=2); p.add_argument('--cols', type=int, default=8); a = p.parse_args()
    T = Take(a.src); W, H = map(int, a.size.split('x')); S = Stage(W, H, a.ss); f0, f1 = (float(x) for x in a.span.split(',')) if a.span else (0, T.n - 1); F = np.linspace(f0, f1, a.sheet) if a.sheet else np.arange(f0, f1 + 1e-6, 1 / a.slow); root = T.bone('Bip01_Pelvis')[:, :, 3]
    def shot(f):
        B = T.frame(f); g = root[int(f)] * [1, 0, 1] if a.follow else np.zeros(3); at = (a.at if a.at is not None else np.array([0, .95, 0])) + g; return [S.shoot(B, at + (a.eye - (a.at if a.at is not None else np.array([0, .95, 0])) if a.eye is not None else np.array(VIEWS[v])), at, a.fov, extra=T.props(f)) for v in (['x'] if a.eye is not None else a.views.split(','))]
    if a.sheet: R = [np.vstack(shot(f)) for f in F]; R += [np.zeros_like(R[0])] * (-len(R) % a.cols); save(a.out, np.vstack([np.hstack(R[i:i + a.cols]) for i in range(0, len(R), a.cols)]), 88)
    else: video(a.out, (np.hstack(shot(f)) for f in F), a.fps)
