"""Draws posed bodies fast and without a browser: the game's own .glb files, their skeleton, skin weights and pictures, one sun, soft shadow, sky light.
    from draw import Body, Stage;  b = Body('assets/humans/hero/marco.glb');  s = Stage(720, 900);  img = s.shoot([(b, M)], eye, at, fov)
M: a 4x4 world matrix per bone (b.world(rotations by name) makes them).  About 0.1 s a picture.  video(path, frames, fps) writes an mp4."""
import ctypes, io, json, os, struct, subprocess, sys, tempfile, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(HERE + '/../../..'); _so = os.path.join(tempfile.gettempdir(), f'pw_draw_{os.getuid()}.so')
if not os.path.exists(_so) or os.path.getmtime(_so) < os.path.getmtime(HERE + '/draw.c'): subprocess.check_call(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-shared', '-fPIC', HERE + '/draw.c', '-o', _so, '-lm'])
L = ctypes.CDLL(_so); fp = lambda a: None if a is None else a.ctypes.data_as(ctypes.POINTER(ctypes.c_float)); ip = lambda a: a.ctypes.data_as(ctypes.POINTER(ctypes.c_int)); F32 = lambda a: np.ascontiguousarray(a, np.float32)
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4, MAT4=16)
def quat(q): x, y, z, w = np.moveaxis(np.asarray(q, float), -1, 0); return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1).reshape(np.shape(x) + (3, 3))
def axis(v, deg): v = np.asarray(v, float); v = v / np.linalg.norm(v); a = np.radians(deg) / 2; return np.r_[v * np.sin(a), np.cos(a)]
class Glb:
    def __init__(s, path): b = open(path, 'rb').read(); n, = struct.unpack('<I', b[12:16]); s.j = json.loads(b[20:20 + n]); s.b = b[28 + n:]
    def acc(s, i, raw=False):
        a = s.j['accessors'][i]; k, t = NC[a['type']], CT[a['componentType']]
        def view(v, off, n, k, t):
            v = s.j['bufferViews'][v]; o = v.get('byteOffset', 0) + off; st = v.get('byteStride') or k * np.dtype(t).itemsize
            return np.ndarray((n, k), t, s.b, o, (st, np.dtype(t).itemsize)).copy()
        r = view(a['bufferView'], a.get('byteOffset', 0), a['count'], k, t) if 'bufferView' in a else np.zeros((a['count'], k), t)
        if 'sparse' in a: q = a['sparse']; r[view(q['indices']['bufferView'], q['indices'].get('byteOffset', 0), q['count'], 1, CT[q['indices']['componentType']])[:, 0]] = view(q['values']['bufferView'], q['values'].get('byteOffset', 0), q['count'], k, t)
        if a.get('normalized') and not raw: r = np.maximum(r / float(np.iinfo(t).max), -1)
        return r
    def image(s, i): im = s.j['images'][i]; v = s.j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); return np.asarray(Image.open(io.BytesIO(s.b[o:o + v['byteLength']])).convert('RGBA'))
class Body:
    def __init__(s, path, small=1024):
        g = Glb(path if os.path.isabs(path) else os.path.join(ROOT, path)); N = g.j['nodes']; s.parts = []; s.names = [n.get('name', '').replace(' ', '_') for n in N]; s.par = [-1] * len(N)
        for i, n in enumerate(N): [s.par.__setitem__(c, i) for c in n.get('children', [])]
        s.local = [(np.array(n.get('translation', [0, 0, 0.])), np.array(n.get('rotation', [0, 0, 0, 1.])), np.array(n.get('scale', [1, 1, 1.]))) for n in N]; s.at = {n: i for i, n in enumerate(s.names)}; s.order = []
        def w(i): s.order.append(i); [w(c) for c in N[i].get('children', [])]
        [w(i) for i in g.j['scenes'][0]['nodes']]
        for ni, n in enumerate(N):
            if 'mesh' not in n: continue
            m = g.j['meshes'][n['mesh']]
            for p in m['primitives']:
                A = p['attributes']; mt = g.j['materials'][p['material']] if 'material' in p else {}; pb = mt.get('pbrMetallicRoughness', {}); t = pb.get('baseColorTexture'); tx = None
                if t: x = g.j['textures'][t['index']]; im = g.image(x.get('source', x.get('extensions', {}).get('EXT_texture_webp', {}).get('source'))); k = max(1, max(im.shape[:2]) // small); tx = np.ascontiguousarray(np.asarray(Image.fromarray(im).reduce(k)) if k > 1 else im)
                P = g.acc(A['POSITION']).astype(float); sk = g.j['skins'][n['skin']]; uv = g.acc(A['TEXCOORD_0']).astype(float); X = (t or {}).get('extensions', {}).get('KHR_texture_transform')
                if X: uv = uv * np.array(X.get('scale', [1, 1])) + np.array(X.get('offset', [0, 0]))
                nm = (n.get('name') or m.get('name') or '').lower(); c = np.array(pb.get('baseColorFactor', [1, 1, 1, 1])[:3]); C = g.acc(A['COLOR_0'])[:, :3] if 'COLOR_0' in A else np.ones((len(P), 3))
                W = g.acc(A['WEIGHTS_0']).astype(float); T = {}
                for q, tg in enumerate(p.get('targets', [])): T[(m.get('extras', {}).get('targetNames') or [str(z) for z in range(99)])[q]] = g.acc(tg['POSITION']).astype(float)
                if nm == 'net': continue
                s.parts.append(dict(name=nm, open=(m.get('extras') or {}).get('open'), P=P, N=g.acc(A['NORMAL']).astype(float), uv=F32(uv), C=F32(C * c), F=np.ascontiguousarray(g.acc(p['indices']).reshape(-1, 3), np.int32), J=g.acc(A['JOINTS_0']).astype(int), W=W / np.maximum(W.sum(1, keepdims=True), 1e-9), joints=np.array(sk['joints']), ib=g.acc(sk['inverseBindMatrices']).astype(float).reshape(-1, 4, 4).transpose(0, 2, 1), tex=tx, mode=2 if mt.get('alphaMode', 'OPAQUE') != 'OPAQUE' or 'hair' in nm else 1 if 'skin' in nm else 0, T=T))
        s.rest = s.world({}); s.aids = 'Bip01_L_Up0' in s.at
        if s.aids: ax = lambda n: (lambda v: v / np.linalg.norm(v))(s.local[s.at[n]][0]); s.axes = {f'Bip01_{S}_{b}': ax(f'Bip01_{S}_{c}') for S in 'LR' for b, c in (('UpperArm', 'Forearm'), ('Forearm', 'Hand'), ('Thigh', 'Calf'))}
    def world(s, rot, pos=None, root=np.eye(4)):
        """rot: turns by bone name, on top of the rest pose, in the bone's own frame (a quaternion). pos: places by name (in the parent). root: where the whole body stands."""
        if getattr(s, 'aids', False) and rot: sys.path.insert(0, HERE + '/../people'); import rig; rot = {**rot, **rig.help_turns(rot, s.axes)}
        M = np.zeros((len(s.names), 4, 4))
        for i in s.order:
            t, q, sc = s.local[i]; n = s.names[i]; R = quat(q) if n not in rot else quat(q) @ quat(rot[n]); A = np.eye(4); A[:3, :3] = R * sc; A[:3, 3] = pos[n] if pos and n in pos else t; M[i] = (M[s.par[i]] if s.par[i] >= 0 else root) @ A
        return M
    def skin(s, M, morph=None, only=None, coat=None):
        out = []
        for p in s.parts:
            if only and not any(o in p['name'] for o in only): out.append(None); continue
            P = p['P']
            if coat is not None and p['name'] == 'jacket': out.append(coat); continue
            if morph: P = P + sum(p['T'][k] * v for k, v in morph.items() if k in p['T'] and abs(v) > 1e-3)
            B = (M[p['joints']] @ p['ib'])[:, :3]; J, W = p['J'], p['W']; A = (B[J] * W[..., None, None]).sum(1); out.append((np.einsum('nij,nj->ni', A[:, :, :3], P) + A[:, :, 3], np.einsum('nij,nj->ni', A[:, :, :3], p['N'])))
        return out
def look(eye, at, fov, W, H):
    f = np.asarray(at, float) - eye; f /= np.linalg.norm(f); r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, f); k = H / 2 / np.tan(np.radians(fov) / 2)
    row = lambda v, c: np.r_[v, -v @ eye] * c; w = np.r_[f, -f @ eye]; return F32(np.stack([row(r, k) + w * W / 2, -row(u, k) + w * H / 2, w, w])), k
class Stage:
    def __init__(s, W, H, ss=2, sun=(.5, .75, .55), ground=True, hour=None): s.W, s.H, s.ss, s.bare = W, H, ss, False; s.sun = np.array(sun) / np.linalg.norm(sun); s.ground = ground; s.sunC, s.sky, s.gnd = F32([2.5, 2.25, 1.9]), F32([.62, .74, .95]), F32([.42, .38, .32]); s.bg = np.array([.36, .42, .5])
    def shoot(s, bodies, eye, at, fov=30, lines=(), extra=(), n=1536):
        """bodies: (Body, bone matrices[, morphs]). lines: (points, colour, width in px[, on top]) drawn over it. extra: (P, N, F, colour) plain meshes."""
        W, H = s.W * s.ss, s.H * s.ss; eye = np.asarray(eye, float); V, k = look(eye, at, fov, W, H); img = np.zeros((H, W, 3), np.float32); zb = np.zeros((H, W), np.float32); idb = np.zeros((H, W), np.int32); D = []
        for bi, b in enumerate(bodies):
            for p, q in zip(b[0].parts, b[0].skin(b[1], b[2] if len(b) > 2 else None, None, b[3] if len(b) > 3 else None)):
                if q is not None: D.append((F32(q[0]), F32(q[1]), p['uv'], p['C'], p['F'][:p['open'] // 3] if p['open'] and not s.bare else p['F'], p['tex'], p['mode'], bi + 1))
        for P, N, F, c in extra: D.append((F32(P), F32(N), F32(np.zeros((len(P), 2))), F32(c if np.ndim(c) > 1 else np.tile(c, (len(P), 1))), np.ascontiguousarray(F, np.int32), None, 0, 90))
        A = np.concatenate([d[0] for d in D]); c = (A.min(0) + A.max(0)) / 2; R = np.linalg.norm(A - c, axis=1).max() + .1; z = -s.sun; x = np.cross(z, [0, 1, 0]); x /= np.linalg.norm(x); y = np.cross(x, z); q = n / 2 / R
        S = F32(np.stack([np.r_[x * q, n / 2 - x @ c * q], np.r_[y * q, n / 2 - y @ c * q], np.r_[z, -z @ c], [0, 0, 0, 1]])); sm = np.full((n, n), 1e9, np.float32); sun = F32(s.sun)
        for d in D: L.shadow(len(d[0]), fp(d[0]), len(d[4]), ip(d[4]), fp(S), n, fp(sm))
        if s.ground: g = 6.; G = np.array([[c[0] - g, 0, c[2] - g], [c[0] + g, 0, c[2] - g], [c[0] + g, 0, c[2] + g], [c[0] - g, 0, c[2] + g]]); m = 24; gx, gz = np.meshgrid(np.linspace(-g, g, m + 1), np.linspace(-g, g, m + 1)); G = np.stack([gx.ravel() + round(c[0]), 0 * gx.ravel() - .002, gz.ravel() + round(c[2])], 1); I = np.arange(m * (m + 1)).reshape(m, m + 1)[:, :-1].ravel(); D.append((F32(G), F32(np.tile([0, 1, 0], (len(G), 1))), F32(G[:, [0, 2]] / 1.), F32(np.ones((len(G), 3))), np.ascontiguousarray(np.r_[np.c_[I, I + m + 1, I + 1], np.c_[I + 1, I + m + 1, I + m + 2]], np.int32), _tile(), 0, 0))
        for P, N, UV, C, F, t, mode, i in D: L.draw(W, H, fp(V), fp(F32(eye)), fp(S), n, fp(sm), fp(sun), fp(s.sunC), fp(s.sky), fp(s.gnd), fp(P), fp(N), fp(UV), fp(C), len(F), ip(F), t.ctypes.data_as(ctypes.POINTER(ctypes.c_ubyte)) if t is not None else None, t.shape[1] if t is not None else 0, t.shape[0] if t is not None else 0, mode, i, fp(img), fp(zb), ip(idb))
        L.ao(W, H, fp(zb), ctypes.c_float(.10), ctypes.c_float(k), ctypes.c_float(.75), fp(img)); img[zb <= 0] = s.bg; s.z, s.id = zb, idb
        a = img * .62; a = (a * (2.51 * a + .03)) / (a * (2.43 * a + .59) + .14); a = np.clip(a, 0, 1) ** (1 / 2.2); im = (a * 255).astype(np.uint8); s.proj = lambda p: ((np.c_[p, np.ones(len(p))] @ V.T)[:, :2] / (np.c_[p, np.ones(len(p))] @ V.T)[:, 3:]) / s.ss
        im = im.reshape(s.H, s.ss, s.W, s.ss, 3).mean((1, 3)).astype(np.uint8)
        if lines:
            import cv2; im = np.ascontiguousarray(im)
            for l in lines: p = np.round(s.proj(np.asarray(l[0], float)) * 16).astype(int); cv2.polylines(im, [p.reshape(-1, 1, 2)], False, tuple(int(v) for v in l[1]), l[2], cv2.LINE_AA, 4)
        return im
_T = None
def _tile():
    global _T
    if _T is None: a = np.full((256, 256, 4), 255, np.uint8); a[..., :3] = [150, 146, 138]; a[:3] = a[:, :3] = [112, 110, 106, 255]; r = np.random.default_rng(1).integers(-7, 8, (256, 256, 1)); a[..., :3] = np.clip(a[..., :3] + r, 0, 255); _T = np.ascontiguousarray(a)
    return _T
def video(path, frames, fps=30, crf=19):
    p = None
    for f in frames:
        if p is None: h, w = f.shape[:2]; p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', str(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', str(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path], stdin=subprocess.PIPE)
        p.stdin.write(np.ascontiguousarray(f, np.uint8).tobytes())
    p.stdin.close(); p.wait()
def save(path, im, q=90): Image.fromarray(im).save(path, quality=q)
