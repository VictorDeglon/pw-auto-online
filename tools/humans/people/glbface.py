#!/usr/bin/env python3
"""The faces in a game file, drawn without a browser, to check its shapes:  python3 glbface.py FILE.glb OUT.jpg name[=amount][+name..] ...   ("rest" for none)"""
import sys, json, struct, numpy as np, cv2, soft
b = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]; T = {5120: np.int8, 5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; W = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4, MAT4=16)
def view(v, t, c, k, o=0): v = j['bufferViews'][v]; s = v.get('byteStride', 0); w = np.dtype(t).itemsize * k; a = np.frombuffer(B, np.uint8, (s or w) * c, v['byteOffset'] + o).reshape(c, s or w)[:, :w]; return np.frombuffer(a.tobytes(), t).reshape(c, k)
def acc(i):
    a = j['accessors'][i]; t, k = T[a['componentType']], W[a['type']]; o = view(a['bufferView'], t, a['count'], k).copy() if 'bufferView' in a else np.zeros((a['count'], k), t)
    if 'sparse' in a: s = a['sparse']; o[view(s['indices']['bufferView'], T[s['indices']['componentType']], s['count'], 1)[:, 0]] = view(s['values']['bufferView'], t, s['count'], k)
    return o / np.iinfo(t).max if a.get('normalized') else o
def picture(m): i = j['textures'][j['materials'][m]['pbrMetallicRoughness']['baseColorTexture']['index']]['extensions']['EXT_texture_webp']['source']; v = j['bufferViews'][j['images'][i]['bufferView']]; return cv2.imdecode(np.frombuffer(B, np.uint8, v['byteLength'], v['byteOffset']), -1)
M = {m['name']: m for m in j['meshes']}; out = []; eye = next(x for x in j['nodes'] if x.get('name') == 'EyeL')
for a in sys.argv[3:]:
    ms = []; c = None
    for name in ('skin', 'eyes', 'hair'):
        m = M[name]; p = m['primitives'][0]; P = acc(p['attributes']['POSITION']).astype(float); F = acc(p['indices']).reshape(-1, 3).astype(int); uv = acc(p['attributes']['TEXCOORD_0']); im = picture(p['material']); rgb = (im[..., 2::-1] / 255.) ** 2.2; h, w = rgb.shape[:2]; at = (np.clip((uv[:, 1] * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)); C = cv2.GaussianBlur(rgb.astype(np.float32), (0, 0), 3)[at]
        if name == 'hair': k = uv[:, 1] > .5; F = F[k[F].all(1)]; C = np.tile([.02, .014, .010], (len(P), 1))
        if name == 'skin': C[P[:, 1] < 0] = 0; c = P
        for t in ([] if a == 'rest' else a.split('+')): q, _, v = t.partition('='); i = m['extras']['targetNames'].index(q) if 'targets' in p else None; P = P + float(v or 1) * acc(p['targets'][i]['POSITION']) if i is not None else P
        ms.append(dict(V=P, Q=np.c_[F, F[:, 2]], colour=C, kind=0 if name == 'skin' else 1, rough=.5))
    top = c[:, 1].max(); im = soft.shot(ms, [], at=(0, top - .135, .05), yaw=18, height=.26, size=(330, 400)); im = np.ascontiguousarray(im).copy(); cv2.putText(im, a, (8, 392), 0, .5, (255, 255, 255), 1, cv2.LINE_AA); out.append(im)
while len(out) % 5: out.append(out[0] * 0)
cv2.imwrite(sys.argv[2], np.vstack([np.hstack(out[i:i + 5]) for i in range(0, len(out), 5)]))
