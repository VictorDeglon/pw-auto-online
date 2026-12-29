# A figure's forearms and hands where the pieces of its texture meet: the pieces were lit apart, so along a seam the tone jumps, and just inside a piece's border lies a dark crumb of its neighbour.
# Here a spot's tone comes from where it is on the body (the mean of the skin round it, in space, not in the texture), so both sides of a seam agree; the pores stay.
# (seams.py closes the black between the pieces and mends the face; this one comes after it.)
#   python3 tools/humans/armskin.py IN.glb OUT.glb [--show DIR]      the face, the clothes and the mesh are not touched
import io, json, struct, sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
src, out = sys.argv[1:3]; show = sys.argv[sys.argv.index('--show') + 1] if '--show' in sys.argv else None
b = open(src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); B = bytearray(b[28 + n:]); V = J['bufferViews']
def acc(i):
    a = J['accessors'][i]; v = V[a['bufferView']]; t = {5126: 'f4', 5125: 'u4', 5123: 'u2', 5121: 'u1', 5122: 'i2', 5120: 'i1'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; s = v.get('byteStride') or np.dtype(t).itemsize * k; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    r = np.lib.stride_tricks.as_strided(np.frombuffer(bytes(B[o:o + s * a['count']]) + b'\0' * 16, 'u1'), (a['count'], np.dtype(t).itemsize * k), (s, 1)).copy().view('<' + t).reshape(-1, k).astype(float)
    return r / np.iinfo(t).max if a.get('normalized') else r
p = J['meshes'][0]['primitives'][0]; P, UV, I = acc(p['attributes']['POSITION']), acc(p['attributes']['TEXCOORD_0']), acc(p['indices']).astype(int).reshape(-1, 3)
iv = V[J['images'][0]['bufferView']]; raw = bytes(B[iv.get('byteOffset', 0):iv.get('byteOffset', 0) + iv['byteLength']]); A = np.asarray(Image.open(io.BytesIO(raw)).convert('RGB')).astype(np.float32) / 255; H, W = A.shape[:2]
# ---- which triangles are bare arm: they follow the arm's bones and are the colour of skin
X = UV % 1.0001 * [W, H] - 0.5; names = [J['nodes'][i].get('name', '') for i in J['skins'][0]['joints']]; arm = np.array([any(w in q.lower() for w in ('arm', 'hand', 'finger', 'thumb', 'index', 'middle', 'ring', 'pinky', 'wrist')) for q in names]); main = acc(p['attributes']['JOINTS_0']).astype(int)[np.arange(len(P)), acc(p['attributes']['WEIGHTS_0']).argmax(1)]
hue = lambda c: (c[..., 0] > .5) & (c[..., 0] > c[..., 1] * 1.12) & (c[..., 1] > c[..., 2] * .98) & (c[..., 0] - c[..., 2] > .1) & (c[..., 2] > .28); skin = hue(nd.gaussian_filter(A, (2, 2, 0)))
size = np.ptp(P, 0).max(); cm = size / 180; pos = np.zeros((H, W, 3), np.float32); own = np.zeros((H, W), bool); used = np.zeros((H, W), bool); some = 0; _, weld = np.unique(np.round(P / size, 5), axis=0, return_inverse=True); weld = weld.ravel(); bare = np.zeros(weld.max() + 1, bool); left = []
def lay(t, sure):
    global some
    q = X[t]; x0, y0 = np.maximum(np.floor(q.min(0)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(q.max(0)).astype(int) + 1, [W - 1, H - 1]); d = (q[1, 0] - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (q[1, 1] - q[0, 1])
    if abs(d) < 1e-9: return True
    yy, xx = np.mgrid[y0:y1 + 1, x0:x1 + 1]; u = ((xx - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (yy - q[0, 1])) / d; v = ((q[1, 0] - q[0, 0]) * (yy - q[0, 1]) - (xx - q[0, 0]) * (q[1, 1] - q[0, 1])) / d; e = 1 / max(np.sqrt(abs(d)), 1)
    m = (u >= -e) & (v >= -e) & (u + v <= 1 + e)
    used[y0:y1 + 1, x0:x1 + 1] |= m
    if not m.any() or not arm[main[t]].all(): return True
    if not sure and skin[y0:y1 + 1, x0:x1 + 1][m].mean() < .55: return False
    some += 1; bare[weld[t]] = True; pos[y0:y1 + 1, x0:x1 + 1][m] = (P[t[0]] + u[m][:, None] * (P[t[1]] - P[t[0]]) + v[m][:, None] * (P[t[2]] - P[t[0]])); own[y0:y1 + 1, x0:x1 + 1] |= m; return True
for t in I: left += [] if lay(t, False) else [t]
for t in left: bare[weld[t]].all() and lay(t, True) # (a sliver of the arm that was painted dark: skin all round it)
# ---- the tone round each spot, in space: skin that is clearly darker or lighter than the arm as a whole doesn't count
med = np.median(A[own & skin], 0); good = own & skin & (np.abs(A - med).max(2) < .14); vox, reach = .5 * cm, 1.6 * cm; lo = pos[own].min(0) - 4 * reach; dim = np.ceil((pos[own].max(0) + 4 * reach - lo) / vox).astype(int); g = (pos - lo) / vox; ig = np.round(g[good]).astype(int); at = np.ravel_multi_index(ig.T, dim); f3 = lambda w: nd.gaussian_filter(np.bincount(at, w, dim.prod()).reshape(dim).astype(np.float32), reach / vox); w0 = f3(np.ones(len(at)))
tone = np.stack([nd.map_coordinates(f3(A[good][:, k]) / np.maximum(w0, 1e-6), g[own].T, order=1) for k in range(3)], 1); tone = np.where(nd.map_coordinates(w0, g[own].T, order=1)[:, None] > 1e-4, tone, med)
low = np.stack([nd.gaussian_filter(np.where(own, A[..., k], 0), 4) for k in range(3)], -1) / np.maximum(nd.gaussian_filter(own.astype(np.float32), 4), 1e-3)[..., None]; fine = np.clip(A - low, -.018, .018); R = A.copy(); R[own] = np.clip(tone + fine[own], 0, 1)
far, near = nd.distance_transform_edt(~own, return_indices=True); pad = ~own & ~used & (far < 7); R[pad] = R[near[0], near[1]][pad] # (and a few pixels past the border: the texture's smaller pictures reach over)
print(f'{len(I)} triangles, {some} of bare arm, {own.sum()} pixels; changed by {np.abs(R - A)[own].mean() * 255:.1f} of 255 on average')
im = Image.fromarray((R * 255 + .5).astype('u1')); f = io.BytesIO(); im.save(f, 'WEBP', quality=92, method=6); d = f.getvalue(); print('texture', len(raw), '->', len(d), 'bytes')
if show: im.save(show + '/after.png'); Image.fromarray((np.abs(R - A) * 255 * 3).clip(0, 255).astype('u1')).save(show + '/change.png')
# ---- back into the file: the texture's bytes swapped, everything after them moved along
parts = []; off = 0
for i, v in enumerate(V):
    s = d if i == J['images'][0]['bufferView'] else bytes(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]); v['byteOffset'] = off; v['byteLength'] = len(s); s += b'\0' * (-len(s) % 4); parts.append(s); off += len(s)
J['buffers'][0]['byteLength'] = off; j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); body = b''.join(parts); open(out, 'wb').write(b'glTF' + struct.pack('<II', 2, 28 + len(j) + len(body)) + struct.pack('<I', len(j)) + b'JSON' + j + struct.pack('<I', len(body)) + b'BIN\0' + body)
