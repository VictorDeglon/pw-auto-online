"""The maps of a garment, painted on its own pattern pieces: woven scan in true size, seams with rows of stitches along every edge, puckers, fading, dirt, dust, wax and grease.
Every edge of a flattened piece is a real seam or hem, so distance to the edge is all the stitching needs."""
import os, numpy as np, cv2, cloth, boots
from gnm import SRC
from raster import paint, fbm
from skin import smooth as ss, lin
C = f'{SRC}/cloth/'
# scan, its size in metres, how much of its contrast to keep, thread colour, rows of stitches (mm from the edge), roughness, how it wears
KIND = {
    'denim': dict(scan='denim_fabric_04', size=.27, con=.85, bump=.22, thread='#b5762f', rows=(2.0, 8.0), rough=.82, fade=(.40, .50, .64), wear=.85),
    'canvas': dict(scan='denim_fabric_04', size=.33, con=.40, bump=.20, thread='#c79a62', rows=(2.0, 8.5), rough=.62, fade=(.50, .33, .20), wear=.6),
    'jersey': dict(scan='cotton_jersey', size=.11, con=.6, bump=.16, thread='#cfc4ae', rows=(5.0,), rough=.88, fade=(.80, .76, .68), wear=.3),
    'corduroy': dict(scan='ribbed_corduroy', size=.16, con=.8, bump=.8, thread='#6b4526', rows=(4.0,), rough=.9, fade=(.30, .20, .13), wear=.6),
    'leather': dict(scan='brown_leather', size=.22, con=.7, bump=.35, thread='#a98256', rows=(3.0,), rough=.46, fade=(.38, .24, .14), wear=1.0),
}
def soft_blur(a, s):
    """A very wide blur, done small."""
    q = max(1, int(s / 4)); b = cv2.resize(a, (a.shape[1] // q, a.shape[0] // q), interpolation=cv2.INTER_AREA); return cv2.resize(cv2.GaussianBlur(b, (0, 0), s / q, borderType=cv2.BORDER_REFLECT), (a.shape[1], a.shape[0]), interpolation=cv2.INTER_LINEAR)
def scan(k, U, W):
    d = C + k['scan'] + '/'; f = lambda n: next(d + x for x in sorted(os.listdir(d)) if x.startswith(n)); n = 2048; sq = lambda a: a if a.shape[:2] == (n, n) else cv2.resize(a, (n, n), interpolation=cv2.INTER_CUBIC); col = np.clip(sq(cv2.imread(f('Diffuse')).astype(np.float32)[..., ::-1] / 255), 0, 1); h = cv2.imread(f('Displacement'), -1).astype(np.float32); h = sq(h if h.ndim == 2 else h[..., 0]); ro = np.clip(sq(cv2.imread(f('Rough'), 0).astype(np.float32) / 255), 0, 1); col = col ** 2.2; wrap = lambda a, s: soft_blur(np.pad(a, [(n // 4, n // 4)] * 2 + [(0, 0)] * (a.ndim - 2), mode='wrap'), s)[n // 4:-n // 4, n // 4:-n // 4]; col = col / wrap(col, n / 12); h = h - wrap(h, n / 40); h /= h.std() * 2 + 1e-9; X, Y = np.float32(U / k['size'] % 1 * n), np.float32(W / k['size'] % 1 * n); s = lambda a: cv2.remap(a, X, Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP); return s(col), np.clip(s(h), -2, 2), s(ro) / ro.mean()
def curvature(P, F):
    N = cloth.vnormals(P, F); e, _ = cloth.edges(F); d = P[e[:, 1]] - P[e[:, 0]]; l2 = np.maximum((d * d).sum(1), 1e-10); k = np.zeros(len(P)); w = np.zeros(len(P))
    for i, s in ((0, -1), (1, 1)): np.add.at(k, e[:, i], s * (d * N[e[:, i]]).sum(1) / l2); np.add.at(w, e[:, i], 1)
    k = k / np.maximum(w, 1); f = lambda v: (lambda a: (np.add.at(a, e[:, 0], v[e[:, 1]]), np.add.at(a, e[:, 1], v[e[:, 0]]), a / np.maximum(w, 1))[2])(np.zeros(len(v)))
    for _ in range(7): k = k * .5 + f(k) * .5
    return k, N # > 0: a ridge
def maps(r, kind, tint, n, rng, d, body):
    k = KIND[kind]; F, uv, P = r['F'], r['uv'], r['P']; size = np.asarray(r.get('size', (r['metres'], r['metres']))); cur, N = curvature(P, F); op = np.asarray(r.get('open', np.ones(len(P))), float); m = 1024; att, hit = paint(np.c_[F, F[:, 2]], np.concatenate([uv, uv[:, 2:]], 1), np.c_[P, N, cur, op], m); up = lambda a: cv2.resize(np.float32(a), (n, n), interpolation=cv2.INTER_LINEAR); p, nn, cu, on = att[..., :3], att[..., 3:6], att[..., 6], att[..., 7]
    mask = np.zeros((n, n), np.uint8); [cv2.fillConvexPoly(mask, np.int32(np.round(t * [n * 16, -n * 16] + [0, n * 16])), 1, cv2.LINE_8, 4) for t in uv] if len(F) < 200000 else None
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((3, 3))); px = size / n; yy, xx = np.mgrid[0:n, 0:n].astype(np.float32); U, W = xx * px[0], yy * px[1]; con, _ = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); arc = np.zeros((n, n), np.float32); edge = np.ones((n, n), np.uint8)
    for c in con: q = c[:, 0]; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0) * px, axis=1))]; arc[q[:, 1], q[:, 0]] = np.convolve(np.pad(s, 4, mode='edge'), np.ones(9) / 9, 'valid'); edge[q[:, 1], q[:, 0]] = 0
    dist, lab = cv2.distanceTransformWithLabels(edge, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ey, ex = np.nonzero(edge == 0); idx = np.zeros(lab.max() + 1, np.int64); idx[lab[ey, ex]] = np.arange(len(ey)); near = idx[lab]; S = arc[ey, ex][near]; D = dist * float(px.mean()) * 1000; opn = up(on)[ey, ex][near] > .6 # mm to the edge; along it; is it a hem
    col, h, ro = scan(k, U, W); tint = np.asarray(tint, np.float32); fade = np.asarray(k['fade'], np.float32); a = tint * np.power(np.maximum(col, .03), k['con']); height = h * k['bump'] * .5; rough = np.clip(k['rough'] * (1 + (ro - 1) * .5), .2, 1)
    cloudy = up(fbm((m, m), 90, rng, 4)); fine = up(fbm((m, m), 14, rng, 3)); ridge = up(np.clip(cu / 28, 0, 1.4)); vale = up(np.clip(-cu / 28, 0, 1.4)); w = k['wear'] * d.get('wear', .6)
    # where a body rubs and the sun falls
    top = up(np.clip(nn[..., 1], 0, 1)); y = up(p[..., 1]); z = up(p[..., 2]); fl = np.zeros_like(D)
    if kind == 'denim': kn, hp = body['knee'], body['hip']; fl = up(np.clip(nn[..., 2], 0, 1)) * (np.exp(-((y - (kn * .35 + hp * .65)) / .13) ** 2) * .9 + np.exp(-((y - kn) / .07) ** 2) * .8) + up(np.clip(-nn[..., 2], 0, 1)) * np.exp(-((y - hp + .05) / .10) ** 2) * .5
    elif kind == 'canvas': fl = top * .45 + up(np.clip(-nn[..., 2] * .2 + .1, 0, 1))
    puck = np.sin(S * 2 * np.pi / .0115 + 2.2 * np.sin(S * 210)) * np.exp(-((D - 5) / 5) ** 2) * (~opn if k['wear'] > .5 else 1); edgew = np.exp(-(D / 1.3) ** 2)
    f = np.clip(w * (fl * .55 + ridge * .5 + edgew * .75 + .28 * np.clip(puck, 0, 1) + .05 * cloudy), 0, .85); a = a * (1 - f[..., None]) + (tint * .35 + fade * .65) * np.power(np.maximum(col, .03), k['con'] * .8) * f[..., None]; a *= (1 - .30 * w * np.clip(vale + .5 * np.clip(-puck, 0, 1), 0, 1.2))[..., None]; a *= np.exp(.045 * cloudy + .015 * fine)[..., None]
    if kind == 'leather': scuff = np.clip(up(fbm((m, m), 30, rng, 5)) - .55, 0, 1) * 1.3 * w; a = a * (1 - scuff[..., None]) + fade * scuff[..., None]; rough = rough + .22 * scuff; height -= .05 * scuff; rough += .10 * cloudy * .5
    if kind == 'canvas': wax = np.clip(ridge * 1.1 + np.clip(cloudy - .3, 0, 1) * .5, 0, 1); rough = np.clip(rough + .20 * wax - .10 * vale, .3, .95); grease = up(np.clip(np.exp(-((p[..., 1] - body['hem']) / .05) ** 2), 0, 1)) * .25; a *= (1 - grease * w)[..., None]
    dust = np.clip((ss(.30, -.02, y) * .75 + .10 * top) * (.65 + .5 * cloudy) * d.get('dust', .6), 0, .8); dc = np.array([.36, .27, .18], np.float32); a = a * (1 - dust[..., None] * .55) + dc * dust[..., None] * .55; rough = np.clip(rough + .15 * dust, 0, 1)
    # the edge itself, then the stitches: a groove, a row of raised threads in it
    height += -.55 * np.exp(-(D / .9) ** 2) + .16 * puck * .5 + .30 * ss(12, 9, D) * ss(0, 1.5, D) * (kind in ('denim', 'canvas')); th = lin(k['thread'])
    for row in k['rows']:
        pitch = .0031 if kind != 'leather' else .0042; q = (S / pitch) % 1; dash = ss(.06, .16, q) * ss(.86, .76, q); wdt = .42; t = np.exp(-((D - row) / wdt) ** 4) * dash; g = np.exp(-((D - row) / 1.1) ** 2); height += -.22 * g + .42 * t * np.sqrt(np.clip(1 - ((D - row) / .7) ** 2, 0, 1)); a = a * (1 - .25 * g[..., None]) ; a = a * (1 - t[..., None]) + th * (.8 + .3 * np.sin(q * np.pi))[..., None] * t[..., None]; rough = rough * (1 - t) + .6 * t
    return dict(colour=np.clip(a, .002, .95), height=height, orm=np.stack([np.clip(1 - .5 * vale - .35 * np.exp(-(D / 1.5) ** 2), 0, 1), np.clip(rough, .15, 1), 0 * D], -1), mask=mask)
USE = dict(jacket=('canvas', 4096), jeans=('denim', 4096), henley=('jersey', 2048), collar=('corduroy', 1024), flaps=('canvas', 1024), boots=('leather', 2048), belt=('leather', 1024), loops=('denim', 256))
def make(d, V, J, out, say=print, fast=False, only=None):
    from person import srgb; import gnm
    ji = lambda n: J[gnm.body()['joints'].index(n)][1]; body = dict(knee=ji('left_knee'), hip=ji('left_leg'), hem=ji('hips') + .045); want = {g['kind']: g for g in d.get('clothes', [])}; src = dict(collar='jacket', flaps='jacket', loops='jeans', belt='boots')
    if only is None and not fast and os.environ.get('WEAVE_JOBS', '2') != '1':  # the jacket takes as long as the rest together
        from concurrent.futures import ProcessPoolExecutor
        with ProcessPoolExecutor(2) as pool: [say(x) for f in [pool.submit(_part, d, V, J, out, fast, o) for o in (['jacket', 'collar', 'flaps'], [k for k in USE if k not in ('jacket', 'collar', 'flaps')])] for x in f.result()]
        return
    for name, (kind, n) in USE.items():
        f = f'{out}/cloth_{name}.npz'
        if not os.path.exists(f) or (only and name not in only): continue
        z = np.load(f); r = {k: z[k] for k in z.files}; r['F'] = r['Q']; g = want.get(name) or want.get(src.get(name), {}); kind = g.get('cloth', kind) if name in want else kind; t = lin(g['colour']) if 'colour' in g else r['tint']; t = lin(g[name]) if name in g else t; n = n // 2 if fast else n
        rg = np.random.default_rng(sum(map(ord, name)) + d.get('seed', 0)); m = boots.paint_map(r, t, n, rg, g, scan, paint, fbm, KIND['leather']) if 'plan' in r else maps(r, kind, t, n, rg, g, body); cv2.imwrite(f'{out}/{name}_colour.png', srgb(m['colour'])); cv2.imwrite(f'{out}/{name}_height.png', np.uint16(np.clip(m['height'] / 4 + .5, 0, 1) * 65535)); cv2.imwrite(f'{out}/{name}_orm.png', np.uint8(np.clip(m['orm'], 0, 1) * 255 + .5)[..., ::-1]); say(f'maps {name} {n}')
def _part(d, V, J, out, fast, only): o = []; make(d, V, J, out, o.append, fast, only); return o
