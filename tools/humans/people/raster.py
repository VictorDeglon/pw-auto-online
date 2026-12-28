"""Paints vertex values into a texture layout (numba, a fraction of a second at 2048)."""
import numpy as np, numba as nb, cv2
@nb.njit(cache=True)
def _paint(px, A, n, out, hit):
    for i in range(px.shape[0]):
        x0, y0, x1, y1, x2, y2 = px[i, 0, 0], px[i, 0, 1], px[i, 1, 0], px[i, 1, 1], px[i, 2, 0], px[i, 2, 1]; d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(d) < 1e-9: continue
        for y in range(max(0, int(min(y0, y1, y2) - 1)), min(n - 1, int(max(y0, y1, y2) + 1)) + 1):
            for x in range(max(0, int(min(x0, x1, x2) - 1)), min(n - 1, int(max(x0, x1, x2) + 1)) + 1):
                X, Y = x + .5, y + .5; b = ((X - x0) * (y2 - y0) - (x2 - x0) * (Y - y0)) / d; c = ((x1 - x0) * (Y - y0) - (X - x0) * (y1 - y0)) / d
                if b < -.02 or c < -.02 or b + c > 1.02: continue
                hit[y, x] = 1
                for k in range(A.shape[2]): out[y, x, k] = (1 - b - c) * A[i, 0, k] + b * A[i, 1, k] + c * A[i, 2, k]
def paint(quads, uvs, values, n, fill=True):
    """values: one row a vertex. Returns [n, n, k] (row 0 at the top, v = 1) and which texels have a surface; the rest take their nearest neighbour's."""
    T = np.concatenate([uvs[:, [0, 1, 2]], uvs[:, [0, 2, 3]]]).astype(np.float64) * [n, -n] + [0, n]; F = np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]]); v = values.reshape(len(values), -1).astype(np.float64)
    out = np.zeros((n, n, v.shape[1])); hit = np.zeros((n, n), np.uint8); _paint(T, v[F], n, out, hit)
    if fill:
        _, lab = cv2.distanceTransformWithLabels(1 - hit, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); idx = np.zeros(lab.max() + 1, np.int64); yy, xx = np.nonzero(hit); idx[lab[yy, xx]] = yy * n + xx; out = out.reshape(-1, v.shape[1])[idx[lab]].reshape(out.shape)
    return out.astype(np.float32), hit > 0
def fbm(shape, cell, rng, octaves=4, gain=.5):
    """Soft noise, mean 0, about -1..1; cell: the size in texels of its largest lumps."""
    o = np.zeros(shape, np.float32); a, t = 1., 0.
    for k in range(octaves):
        c = max(1.5, cell / 2 ** k); g = rng.normal(size=(int(shape[0] / c) + 3, int(shape[1] / c) + 3)).astype(np.float32); o += a * cv2.resize(g, (shape[1], shape[0]), interpolation=cv2.INTER_CUBIC); t += a * a; a *= gain
    return o / (t ** .5 * 1.6)
