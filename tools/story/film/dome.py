#!/usr/bin/env python3
"""The picture's sky all the way round, for every shot under it: python3 tools/story/film/dome.py PLATES_DIR
Where the painter painted it is the far plate itself (finish.js shows that one, to the pixel). Beyond its edges the colours go on by how far a place is from the sun, and the clouds are the picture's own, from the parts of it without a sun.
Out: PLATES_DIR/dome.raw (W x H, RGB, eight bits), across: 360 degrees from the picture's middle, down: from 62 degrees up to 4 below the horizon."""
import sys, json, numpy as np
from PIL import Image
from scipy import ndimage as nd
D = sys.argv[1]; M = json.load(open(D + '/plates.json')); w, h = M['size']['far']; Z = M['Z']; P = np.fromfile(D + '/far.raw', np.uint8).reshape(h, w, 4)[..., :3]
P = np.asarray(Image.fromarray(P).resize((1672, 941), Image.BOX), np.float32) / 255; F, CX, CY = 1448., 836., 486.; W, H = 6144, 1126; EL0, EL1 = 62., -4.
az = ((np.arange(W) + .5) / W - .5) * 2 * np.pi; el = np.radians(EL0 + (EL1 - EL0) * (np.arange(H) + .5) / H); AZ, EL = np.meshgrid(az, el)
sa, se = np.arctan((1400 - CX) / F), np.arctan((CY - 453) / F)
# the low colours: the picture's own columns, by how far they are from the sun (its left side has room for 40 degrees of that), then held and slowly darker
small = lambda q, s: np.stack([nd.gaussian_filter(q[..., c], s, mode='nearest') for c in range(3)], -1); S = P[:474].copy(); S[330:, :540] = S[330:, 540:541]  # (no hills in it)
q4 = np.asarray(Image.fromarray((S * 255).astype(np.uint8)).resize((418, 118), Image.BOX), np.float32) / 255; low4 = small(q4, 5.5); hw, hh = W // 6, H // 3; at3 = lambda im, v, u: np.stack([nd.map_coordinates(im[..., c], [v, u], order=1, mode='nearest') for c in range(3)], -1)
a3, e3 = np.meshgrid(((np.arange(hw) + .5) / hw - .5) * 2 * np.pi, np.radians(EL0 + (EL1 - EL0) * (np.arange(hh) + .5) / hh)); d3 = np.abs((a3 - sa + np.pi) % (2 * np.pi) - np.pi); u3 = 1400 - F * np.tan(np.minimum(np.where(d3 < .55, d3, .55 + (d3 - .55) * .22), .72)); v3 = CY - F * np.tan(np.clip(e3, 0, .5)); b3 = at3(low4, np.clip(v3, 14, 466) / 4, np.clip(u3, 150, 1660) / 4)
back = np.clip((d3 - .7) / 1.7, 0, 1)[..., None]; up = np.clip((e3 - .3) / .75, 0, 1)[..., None]; dusk = np.array([.34, .235, .285]) + np.array([.13, .03, -.05]) * np.exp(-np.clip(e3, 0, 1) / .16)[..., None]; b3 = b3 * (1 - back * .8) + dusk * back * .8; b3 = b3 * (1 - up * .75) + np.array([.255, .185, .245]) * up * .75; b3 = small(b3, 5); base = np.stack([np.asarray(Image.fromarray(b3[..., c].astype(np.float32)).resize((W, H), Image.BICUBIC)) for c in range(3)], -1)
# the clouds: what the picture has over its low colours, from left of the sun; two sets of it side by side, each hiding where the other begins again, larger the higher
lo = np.stack([np.asarray(Image.fromarray(low4[..., c]).resize((1672, 474), Image.BICUBIC)) for c in range(3)], -1); det = P[:474] - lo; u0, u1, v0, v1 = 330., 1170., 6., 372.
def lay(sx, sy, big):  # one set: its place in the picture and how much it counts there
    x = (AZ / (2 * np.pi) * round(2 * np.pi * F / big / (u1 - u0)) + sx) % 1; y = (np.log1p(np.clip(EL, 0, 2) * 3.2) / np.log1p(3.2 * .3) * .97 / 1.0 * (1.25 / big) + sy) % 1; w = np.minimum(1, np.minimum(x, 1 - x) / .3) * np.minimum(1, np.minimum(y, 1 - y) / .3); return at3(det, v1 - y * (v1 - v0), u0 + x * (u1 - u0)), (w * w)[..., None]
A = [lay(0, .02, 1.15), lay(.5, .37, 1.15), lay(.27, .7, 1.4)]; n = sum(w for _, w in A) + 1e-3; cl = sum(c * w for c, w in A) / np.sqrt(sum(w * w for _, w in A) + 1e-3) * np.clip(n * 2, 0, 1); fade = np.clip((EL - .05) / .07, 0, 1)[..., None]; back = np.clip((np.abs((AZ - sa + np.pi) % (2 * np.pi) - np.pi) - .7) / 1.7, 0, 1)[..., None]
out = base + cl * (.3 + .8 * base.mean(-1, keepdims=True) / low4.mean()) * fade * (1 - .25 * back)
# and the picture where it is the picture
u = CX + F * np.tan(np.clip(AZ, -1.2, 1.2)); v = CY - F * np.tan(EL) / np.cos(np.clip(AZ, -1.2, 1.2)); inn = np.clip(np.minimum.reduce([u - 4, 1668 - u, v - 4]) / 150, 0, 1) * (np.abs(AZ) < 1) * np.clip((485 - v) / 3, 0, 1); inn = inn * (1 - np.clip((560 - u) / 160, 0, 1) * np.clip((v - 250) / 90, 0, 1)); inn = (inn * inn * (3 - 2 * inn))[..., None]  # (not where the hill stood: what is filled in there is rough)
pic = np.stack([nd.map_coordinates(P[..., c], [np.clip(v, 0, 486), np.clip(u, 0, 1671)], order=1) for c in range(3)], -1); out = out * (1 - inn) + pic * inn; out = np.where((EL < 0)[..., None], out * np.clip(1 + EL * 6, .5, 1)[..., None], out)
I = (np.clip(out, 0, 1) * 255 + .5).astype(np.uint8); I.tofile(D + '/dome.raw'); M['dome'] = [W, H, EL0, EL1]; json.dump(M, open(D + '/plates.json', 'w'), indent=1); Image.fromarray(I).resize((2048, 375)).save(D + '/dome.jpg', quality=92); print('dome', W, H)
