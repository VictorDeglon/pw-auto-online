"""One person's skin maps from the carried scans: colour, height (mm), and roughness / oil / blood depth.
The scans come very light and very dark; a real tone sits between them the way pigment works, as a product (Beer-Lambert), then is brought to the asked colour. Sun, freckles, moles, stubble shadow, scars and age go on top."""
import numpy as np, cv2, gnm, measure
from raster import paint, fbm
lin = lambda h: np.array([((c / 255 + .055) / 1.055) ** 2.4 if c / 255 > .04045 else c / 255 / 12.92 for c in bytes.fromhex(h.lstrip('#'))], np.float32)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
G3 = lambda im, s: cv2.GaussianBlur(im, (0, 0), s)

def fields(V, N, part, n):
    """Where things are on this layout: position, normal, and soft masks from distances to landmarks (all n by n)."""
    b = gnm.body(); q, uv = b['quads'], b['quad_uvs']; box = (0, .5, .5) if part == 'head' else (0, 0, 1); u = (uv - [box[0], box[1]]) / box[2]; sk = (b['G']['skin_exterior'][q] > .5).all(1); keep = sk & (u.reshape(len(u), -1).min(1) > -.001) & (u.reshape(len(u), -1).max(1) < 1.001)
    g = np.stack([b['G'][k] for k in ('upper_lip_region', 'lower_lip_region', 'nose_region', 'ears', 'left_hand', 'right_hand')], 1); m, hit = paint(q[keep], u[keep], np.c_[V, N, g], n); return m[..., :3], m[..., 3:6], m[..., 6:], hit
def near(P, pts, r): d = np.min([np.linalg.norm(P - np.asarray(p, np.float32), axis=-1) for p in pts], 0); return np.exp(-(d / r) ** 2)

def lips(P, L):
    """1 on the lips, by their outline seen from the front (the 12 outer landmarks, rounded), fading over a millimetre."""
    c = L[48:60, :2]; t = np.linspace(0, 12, 145)[:-1]; i = t.astype(int); f = (t - i)[:, None]; p = [c[(i + o) % 12] for o in (-1, 0, 1, 2)]; o = .5 * (2 * p[1] + (p[2] - p[0]) * f + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * f ** 2 + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * f ** 3)
    lo = c.min(0) - .01; r = 8000.; W, H = (int(v) for v in (np.ptp(c, axis=0) + .02) * r); m = np.zeros((H, W), np.float32); cv2.fillPoly(m, [np.int32((o - lo) * r * 16)], 1, cv2.LINE_8, 4); m = G3(m, 6); return cv2.remap(m, np.float32((P[..., 0] - lo[0]) * r), np.float32((P[..., 1] - lo[1]) * r), cv2.INTER_LINEAR) * (P[..., 2] > L[48:68, 2].min() - .012)
def make(V, N, d, part, size, rng):
    k = d.get('skin', {}); M = 1024; P, NN, g, hit = fields(V, N, part, M); L = measure.lm(V); up = lambda a: cv2.resize(a.astype(np.float32), (size, size), interpolation=cv2.INTER_LINEAR); load = lambda s: (lambda a: a if a.shape[0] == size else cv2.resize(a, (size, size), interpolation=cv2.INTER_AREA))(np.load(f'{gnm.LIB}/skin_{part}_{s}.npy').astype(np.float32))
    light, dark, crc, disp = load('light'), load('dark'), load('crc'), load('disp'); disp = disp.reshape(size, size); age = load('age').reshape(size, size)
    mel = k.get('melanin', .4); a = np.exp(np.log(np.maximum(light, .004)) * (1 - mel) + np.log(np.maximum(dark, .002)) * mel)
    # bring the cheeks and forehead to the asked tone, keeping the scan's own variation (a little stronger where asked)
    ref = up(near(P, [L[1] * .5 + L[33] * .5, L[15] * .5 + L[33] * .5, (L[19] + L[24]) / 2 + [0, .03, 0]], .025)) if part == 'head' else None
    if part == 'head': mean = (a * ref[..., None]).sum((0, 1)) / ref.sum(); d['_mean'] = mean
    else: mean = d['_mean']
    tone = lin(k.get('tone', '#b98563')); var = k.get('variation', 1.0); a = tone * np.power(np.maximum(a / mean, .02), var)
    y = P[..., 1]; h = V[:, 1].max(); face = smooth(L[8, 1] - .05, L[8, 1] + .02, y) if part == 'head' else 0 * y
    # sun: what faces up and out is darker and redder; under the jaw, the folds and what clothes cover stay paler
    sun = k.get('sun', .3); lit = np.clip(NN[..., 1] * .65 + NN[..., 2] * .45 + .15, 0, 1); hot = near(P, [L[29], L[30], L[28]], .017) * .9 + near(P, [L[1] * .42 + L[31] * .58 + [0, .012, 0], L[15] * .42 + L[35] * .58 + [0, .012, 0]], .02) * .8 + near(P, [(L[21] + L[22]) / 2 + [0, .035, 0]], .035) * .35 if part == 'head' else 0 * y
    covered = 1 - smooth(L[8, 1] - .13, L[8, 1] - .085, y) * (1 if part == 'head' else 1); hand = np.maximum(g[..., 4], g[..., 5]); covered = np.clip(covered - hand, 0, 1)
    s = up(np.clip(lit * .55 + hot * .5 - .35 * covered + hand * .3, -.4, 1.2) + .10 * fbm((M, M), 90, rng, 3)); a *= np.exp(-sun * s[..., None] * np.array([.44, .64, .74], np.float32)); a[..., 0] *= np.exp(sun * .16 * up(hot))
    red = k.get('redness', .3); r = up(np.clip(hot + g[..., 3] * .5 + near(P, [L[33], L[31], L[35]], .009) * .7 + near(P, list(L[36:48]), .0045) * .8 if part == 'head' else hand * .25, 0, 1.4) * (1 + .5 * fbm((M, M), 26, rng, 3))); a *= np.exp(red * r[..., None] * np.array([.05, -.26, -.20], np.float32))
    # broad unevenness, finer mottling
    a *= np.exp(k.get('mottle', .5) * (.05 * up(fbm((M, M), 60, rng, 3)) + .05 * up(fbm((M, M), 12, rng, 2)))[..., None] * np.array([.6, 1., 1.2], np.float32))
    if part == 'head':
        eye = near(P, [(L[40] + L[41]) / 2 + [0, -.006, 0], (L[46] + L[47]) / 2 + [0, -.006, 0]], .010); a *= np.exp(-k.get('tired', .3) * up(eye)[..., None] * np.array([.30, .34, .22], np.float32))
        lm_ = lips(P, L); lipm = up(lm_); lt = np.array([1.02, .74, .74], np.float32) * k.get('lip_dark', 1.0); a *= 1 + (lt - 1) * (lipm * k.get('lip_tint', .5))[..., None]
        # a man's lips: near his own skin's colour, only redder and darker, with a border that wanders and fades; fine lines across them, deeper toward the middle
        rn = np.random.default_rng(d.get('seed', 1) + 77); soft = np.clip(G3(lm_, 5) * 1.25 - .10 + .10 * fbm((M, M), 14, rn, 3) * (lm_ > .02), 0, 1); nat = k.get('lip_natural', 0.); want = tone * np.array([.84, .55, .58], np.float32) * k.get('lip_dark', 1.); lum = a.mean(-1, keepdims=True) / max(1e-4, float((a.mean(-1) * lipm).sum() / lipm.sum())); a = a * (1 - (up(soft) * nat)[..., None]) + want * lum ** .8 * (up(soft) * nat)[..., None]
        x = (P[..., 0] - L[62, 0]) * 1000; y_ = (P[..., 1] - L[62, 1]) * 1000; fan = x / (1 + .035 * np.abs(y_)); q = rn.normal(size=(3, 512)).astype(np.float32); wob = .35 * fbm((M, M), 30, rn, 2); ln = sum(np.interp(fan + wob * w1, np.linspace(-34, 34, 512)[::st], G3(q[j:j + 1], 1.)[0][::st]) * w1 for j, (st, w1) in enumerate(((1, .35), (3, .75), (6, .35)))); ln = np.clip(-ln / (np.std(ln[lm_ > .5]) + 1e-6), -.4, 2.2) * smooth(.45, .95, lm_); lines = up(ln); disp_lip = -lines * .075 * k.get('lip_lines', 1.); a *= np.exp(-np.clip(lines, 0, 2)[..., None] * .10 * nat * np.array([.8, 1., 1.], np.float32))
        # the roots of the lashes darken the rim of the upper lid, and the skin shows darker through the brows
        import eyes; lid = [V[lp[:int(np.argmax(np.abs(V[lp][:, 0]))) + 1]] for lp, _, _ in eyes.lid_loops()]; lid = [np.stack([np.interp(np.linspace(0, len(c) - 1, 90), np.arange(len(c)), c[:, i]) for i in range(3)], 1) for c in lid]; rim = up(near(P, list(np.concatenate(lid)), .0010)); a *= np.exp(-.75 * k.get('lash_line', .8) * rim[..., None] * np.array([.8, 1., 1.05], np.float32))
    if 'marks' in k and part == 'head':  # each has its place in a row, so asking for more adds some and moves none (the editor's way)
        fr, mo = marks(P, NN, hit, L, M, k, size); a *= np.exp(-.55 * fr[..., None] * np.array([.55, .95, 1.15], np.float32) - 1.1 * mo[..., None] * np.array([.55, .95, 1.15], np.float32)); disp = disp + mo * .16
    for kind, count, r0, amt in (('freckles', int(2600 * k.get('freckles', 0)), (.35, .9), .55), ('moles', k.get('moles', 6), (.6, 1.3), 1.1)):
        if not count or part != 'head' or 'marks' in k: continue
        w = (hit * np.clip(hot * 1.0 + .12 if kind == 'freckles' else .25 + 0 * hot, 0, 1) * (NN[..., 2] > -.1) * (y > L[8, 1] - .06) * (1 - np.clip(near(P, list(L[36:48]), .006) + near(P, list(L[48:68]), .006), 0, 1))).ravel(); w /= w.sum(); idx = rng.choice(M * M, count, p=w); mm = float(np.median(np.linalg.norm(np.diff(P[M // 2 - 60:M // 2 + 60, M // 2 - 60:M // 2 + 60], axis=1), axis=-1))) * 1000 * M / size
        lay = np.zeros((size, size), np.float32)
        for i in idx: c = ((np.array([i % M, i // M]) + rng.random(2)) * size / M); rr = rng.uniform(*r0) / mm; cv2.ellipse(lay, (tuple(c), (rr * 2, rr * 2 * rng.uniform(.7, 1.3)), rng.uniform(0, 180)), float(rng.uniform(.35, 1)), -1, cv2.LINE_AA)
        lay = G3(lay, max(.6, .16 / mm)); a *= np.exp(-amt * lay[..., None] * np.array([.55, .95, 1.15], np.float32))
        if kind == 'moles': disp = disp + lay * .16
    if part == 'head' and d.get('hair'): # the scalp is dark between dark roots, and fades out at the hairline
        import hair as hr
        st = {**hr.STYLES[d['hair'].get('style', 'short')], **d['hair'].get('set', {})}; H = hr.Head(V, N, gnm.body()['quads']); sc = cv2.GaussianBlur(np.float32(H.mask(P + np.array([0, -.004 * st.get('soft', 1.), 0], np.float32), st) * (hit > 0)), (0, 0), 3.5 + 4 * (st.get('soft', 1.) - 1)); dk = np.clip(d['hair'].get('melanin', .9), 0, 1) * (1 - d['hair'].get('grey', 0)) * min(1, d['hair'].get('thin', 1)); a *= np.exp(-1.2 * dk * up(sc)[..., None] * np.array([1.0, .85, .70], np.float32))
    # small uneven spots: faint red and brown marks a few millimetres wide, never a pattern
    sp = fbm((M, M), 9, rng, 2); sp2 = fbm((M, M), 14, rng, 2); a *= np.exp(k.get('spots', .5) * (up(np.clip(sp - 1.1, 0, 1.5))[..., None] * np.array([.02, -.16, -.12], np.float32) + up(np.clip(sp2 - 1.2, 0, 1.5))[..., None] * np.array([-.10, -.13, -.15], np.float32)))
    beard = beard_mask(P, NN, L, d) if part == 'head' else None
    if beard is not None and d.get('hair', {}).get('stubble', 0) > 0:
        st = d['hair']['stubble']; follic = np.zeros((size, size), np.float32); mm = float(np.median(np.linalg.norm(np.diff(P[600:760, 440:580], axis=1), axis=-1))) * 1000 * M / size; w = (beard * hit).ravel(); cnt = int(26000 * st); idx = rng.choice(M * M, cnt, p=w / w.sum()); c = (np.stack([idx % M, idx // M], 1) + rng.random((cnt, 2))) * size / M; xy = c.astype(int).clip(0, size - 1); np.maximum.at(follic, (xy[:, 1], xy[:, 0]), rng.uniform(.5, 1, cnt).astype(np.float32)); follic = cv2.dilate(follic, np.ones((2 if size < 3000 else 3,) * 2)) * .85 + G3(follic, 1.1) * 1.4
        g_ = a.mean(-1, keepdims=True) * np.array([.95, .99, 1.02], np.float32); w_ = np.clip(up(G3(beard, 3)) * .24 * st, 0, .38)[..., None]; a = (a * (1 - w_) + g_ * w_) * np.exp(-w_ * .45)  # roots under the skin look blue-grey
        a *= np.exp(-(np.clip(follic, 0, 1) * .75 * min(1, st))[..., None] * np.array([1.0, .95, .86], np.float32))
    for sc in k.get('scars', []): # [landmark, [dx, dy] mm, length mm, angle, width mm]
        c = L[sc[0]] + np.array([sc[1][0], sc[1][1], 0]) / 1000; t = np.radians(sc[3]); dx, dy = (P[..., 0] - c[0]) * 1000, (P[..., 1] - c[1]) * 1000; al = dx * np.cos(t) + dy * np.sin(t); ac = -dx * np.sin(t) + dy * np.cos(t) + .5 * np.sin(al * .55); m = up(np.exp(-(ac / sc[4]) ** 2) * smooth(sc[2] / 2, sc[2] / 2 - 2.5, np.abs(al)) * (NN[..., 2] > .1)); a = a * (1 - .5 * m[..., None]) + (tone * [1.12, 1.0, 1.02]) * .5 * m[..., None]; disp = disp - m * .10
    # height in mm: the scan's folds and pores, more of the aged set with years
    yr = d.get('age', 30); ag = np.clip((yr - 28) / 45, 0, 1) + k.get('weathered', 0) * .35; H = ((disp - .5) * .55 * k.get('pores', 1.0) + (age - .5) * 1.5 * ag)
    if part == 'head': H = H + disp_lip
    base = crc[..., 1] * .62 + .06 + .20 * (1 - k.get('oil', .5)); fine = (disp - G3(disp, 5 * size / 2048)); fine = np.clip(fine / (fine.std() + 1e-6), -2.5, 2.5); breakup = up(fbm((M, M), 5, rng, 2)) * .022 + up(fbm((M, M), 40, rng, 3)) * .018 - fine * .030
    if part == 'head': tz = up(np.clip(near(P, [(L[21] + L[22]) / 2 + [0, .030, 0], (L[19] + L[24]) / 2 + [0, .03, 0]], .030) + near(P, [L[28], L[29], L[30]], .012) + near(P, [L[8] + [0, .012, .004]], .013) * .7, 0, 1)); base = base * .35 + .65 * (.56 - .15 * tz + (crc[..., 1] - crc[..., 1].mean()) * .4)  # forehead, nose and chin shine a little, cheeks hardly; pores and lines break it up
    rough = np.clip(base + breakup, .30, .85); cav = np.clip(crc[..., 0], 0, 1)
    if part == 'head': rough = rough * (1 - lipm) + lipm * (.41 + .1 * (1 - k.get('oil', .5)) + .05 * np.clip(lines, 0, 2))
    return dict(colour=np.clip(a, .003, .9), height=H.astype(np.float32), orm=np.stack([np.clip(.55 + .45 * cav * 1.3, 0, 1), rough, up(np.clip(g[..., 3] + g[..., 2] * .3, 0, 1)) if part == 'head' else up(hand * .3)], -1))

MOLES = 30
def hot_(P, L): return near(P, [L[29], L[30], L[28]], .017) * .9 + near(P, [L[1] * .42 + L[31] * .58 + [0, .012, 0], L[15] * .42 + L[35] * .58 + [0, .012, 0]], .02) * .8 + near(P, [(L[21] + L[22]) / 2 + [0, .035, 0]], .035) * .35
def marks(P, NN, hit, L, M, k, size, rank=False):
    """Freckles and moles in a fixed row (`marks` is its seed): how dark they make the skin; with `rank` also whose number in the row (0..1) each spot has."""
    out = []; mm = float(np.median(np.linalg.norm(np.diff(P[M // 2 - 60:M // 2 + 60, M // 2 - 60:M // 2 + 60], axis=1), axis=-1))) * 1000 * M / size; hot = hot_(P, L)
    for j, (kind, top, r0) in enumerate((('freckles', 2600, (.35, .9)), ('moles', MOLES, (.6, 1.3)))):
        rn = np.random.default_rng([int(k.get('marks', 1)), j]); w = (hit * np.clip(hot + .12 if j == 0 else .25 + 0 * hot, 0, 1) * (NN[..., 2] > -.1) * (P[..., 1] > L[8, 1] - .06) * (1 - np.clip(near(P, list(L[36:48]), .006) + near(P, list(L[48:68]), .006), 0, 1))).ravel().astype(np.float64); w /= w.sum(); at = rn.choice(M * M, top, p=w); jit, rr, asp, turn, dark = rn.random((top, 2)), rn.uniform(*r0, top) / mm, rn.uniform(.7, 1.3, top), rn.uniform(0, 180, top), rn.uniform(.35, 1, top); lay = np.zeros((size, size), np.float32); rk = np.ones((size, size), np.float32); n = min(top, int(top * k.get(kind, 0)) if j == 0 else int(k.get(kind, 0)))
        for i in range(n)[::-1]:
            c = (np.array([at[i] % M, at[i] // M]) + jit[i]) * size / M; box = lambda q: (tuple(float(v) for v in c), (float((rr[i] + q) * 2), float((rr[i] * asp[i] + q) * 2)), float(turn[i])); cv2.ellipse(lay, box(0), float(dark[i]), -1, cv2.LINE_AA); rank and cv2.ellipse(rk, box(2.5), i / top, -1)
        lay = G3(lay, max(.6, .16 / mm)); out.append((lay, rk) if rank else lay)
    return out
def beard_mask(P, NN, L, d):
    """How thick a beard grows: full on chin and lip, less along the jaw, thin and patchy up the cheek, none on the cheekbone or the lips; down the throat to a neckline, up to a sideburn."""
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; jx = abs(L[12, 0]); my, cy, ny = L[62, 1], L[8, 1], L[33, 1]; line = my + .004 + (L[1, 1] - my + .004) * smooth(jx * .50, jx * 1.05, x) ** 1.6
    low = smooth(line + .012, line - .020, y) * smooth(cy - .040, cy - .016, y - .55 * np.maximum(0, x - .015)); lip = smooth(ny - .001, ny - .006, y) * smooth(L[54, 0] + .010, L[54, 0] - .004, x) * (y > my - .002); m = np.maximum(low, lip); side = smooth(jx * 1.02, jx * 1.12, x) * smooth(L[1, 1] + .035, L[1, 1] + .005, y) * (z > L[1, 2] - .012) * smooth(line - .03, line - .01, y); m = np.maximum(m, side * .8)
    chin = near(P, [L[8] + [0, .010, .002], L[7] + [0, .006, 0], L[9] + [0, .006, 0]], .020); jaw = near(P, list(L[3:7]) + list(L[10:14]), .016); w = np.clip(.42 + .60 * chin + .30 * jaw + .38 * lip + .35 * side, 0, 1); dip = near(P, [L[33] + [0, -.006, .001]], .0035) * .55
    soul = near(P, [L[57] + [.012, -.004, 0], L[57] + [-.012, -.004, 0]], .006); back = smooth(L[1, 2] - .030, L[1, 2] - .008, z); return np.clip(m * w * (1 - dip) * (1 - np.clip(lips(P, L) * 1.8, 0, 1)) * (1 - .6 * soul) * back * (NN[..., 1] < .75), 0, 1).astype(np.float32)
