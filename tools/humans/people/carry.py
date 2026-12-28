#!/usr/bin/env python3
"""Resamples Vitruvian's maps through wrap.npz into GNM's layouts, once:  python3 carry.py [head body] -> $PEOPLE_LIB/skin_{head,body}_{light,dark,crc,disp,age}.npy (float16, linear)."""
import sys, os, numpy as np, cv2, OpenEXR, gnm
from concurrent.futures import ProcessPoolExecutor
T4 = f'{gnm.SRC}/vitruvian/x/Vitruvian/textures/4K/'; SRC = {'light': 'skin_light_col', 'dark': 'skin_dark_col', 'crc': 'skin_cavity_rough_coat', 'disp': 'skin_disp', 'age': 'age_skin_disp'}; SIZE = {'head': 4096, 'body': 4096}
def grow(m):
    """The map with its empty texels filled from their nearest neighbour, per chart, and where charts jump."""
    ok = m[..., 2] > 0; _, lab = cv2.distanceTransformWithLabels(np.uint8(~ok), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); idx = np.zeros(lab.max() + 1, np.int64); yy, xx = np.nonzero(ok); idx[lab[yy, xx]] = yy * m.shape[1] + xx; return m.reshape(-1, m.shape[2])[idx[lab]].reshape(m.shape), ok
def one(a):
    part, kind = a; m, ok = grow(np.load(f'{gnm.LIB}/wrap.npz')[part]); n = SIZE[part]; k = n // m.shape[0]
    big = cv2.resize(m[..., :2], (n, n), interpolation=cv2.INTER_LINEAR); near = cv2.resize(m[..., :3], (n, n), interpolation=cv2.INTER_NEAREST); jump = (np.abs(big - near[..., :2]).max(-1) > .004) | (cv2.erode(cv2.dilate(near[..., 2], np.ones((k * 2 + 1,) * 2)), None) != cv2.dilate(cv2.erode(near[..., 2], np.ones((k * 2 + 1,) * 2)), None)); uv = np.where(jump[..., None], near[..., :2], big)
    out = np.zeros((n, n, 1 if kind in ('disp', 'age') else 3), np.float32)
    for t in np.unique(near[..., 2]).astype(int):
        if t < 1: continue
        a = np.asarray(OpenEXR.File(f'{T4}{SRC[kind]}.{1000 + t}.exr').channels()['RGB'].pixels, np.float32); a = a[..., :1] if out.shape[2] == 1 else a; h = a.shape[0]
        r = cv2.remap(a, np.float32(uv[..., 0] * h - .5), np.float32((1 - uv[..., 1]) * h - .5), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); r = r[..., None] if r.ndim == 2 else r; s = near[..., 2] == t; out[s] = r[s]
    np.save(f'{gnm.LIB}/skin_{part}_{kind}.npy', out.astype(np.float16)); p = cv2.resize(out[..., :3], (800, 800), interpolation=cv2.INTER_AREA); p = p if p.ndim == 3 else np.dstack([p] * 3)
    return np.uint8(255 * np.clip((p - .5) * 3 + .5 if kind in ('disp', 'age') else p ** (1 / 2.2) if kind in ('light', 'dark') else p, 0, 1))[..., ::-1]
if __name__ == '__main__':
    parts = sys.argv[1:] or ['head', 'body']; jobs = [(p, k) for p in parts for k in SRC]
    with ProcessPoolExecutor(3) as ex: R = list(ex.map(one, jobs))
    cv2.imwrite(f'{gnm.LIB}/carry.jpg', np.vstack([np.hstack(R[i:i + 5]) for i in range(0, len(R), 5)]))
