#!/usr/bin/env python3
"""Develops the studio's EXRs: denoises (Intel OIDN's network, denoise.py) and applies Blender's AgX view.
  python3 develop.py DIR [--half]  (half: the picture was shot twice as large; keeps a third of the unsmoothed hair and pores and scales down, which holds strands the network wipes out) [--exposure 0.0] [--look 'AgX - Medium High Contrast']   needs numpy, OpenEXR, opencolorio, opencv, torch"""
import sys, os, glob, numpy as np, OpenEXR, cv2, PyOpenColorIO as ocio
from denoise import denoise
D = sys.argv[1]; opt = lambda n, d: sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
CFG = os.environ.get('BLENDER_OCIO') or next(iter(glob.glob(os.path.expanduser('~/tools/blender-sid/usr/share/blender/**/config.ocio'), recursive=True)), None)
cfg = ocio.Config.CreateFromFile(CFG); vt = ocio.DisplayViewTransform(src='Linear Rec.709', display='sRGB', view='AgX')
look = opt('--look', 'AgX - Medium High Contrast'); g = ocio.LegacyViewingPipeline(); g.setDisplayViewTransform(vt); g.setLooksOverrideEnabled(True); g.setLooksOverride(look)
cpu = g.getProcessor(cfg, cfg.getCurrentContext()).getDefaultCPUProcessor()
def layers(p):
    L = {}
    for part in OpenEXR.File(p).parts:
        for n, c in part.channels.items():
            full = n if '.' in n or not part.name() else part.name() + '.' + n; a = np.asarray(c.pixels, np.float32)
            if a.ndim == 3: L[full] = a[..., :3]
            else: b, k = full.rsplit('.', 1); L.setdefault(b, {})[k] = a
    out = {}
    for b, v in L.items(): out[b] = v if not isinstance(v, dict) else np.stack([v.get(k, v.get(q)) for k, q in (('R', 'X'), ('G', 'Y'), ('B', 'Z'))], -1) if all(k in v or q in v for k, q in (('R', 'X'), ('G', 'Y'), ('B', 'Z'))) else None
    return out
for f in sorted(glob.glob(os.path.join(D, '*.exr'))):
    L = layers(f); pick = lambda s: next((v for k, v in L.items() if v is not None and s in k), None); c = pick('Combined'); al = pick('Denoising Albedo'); no = pick('Denoising Normal'); b = f[:-4]
    if '--raw' not in sys.argv and al is not None and no is not None: r = np.minimum(c, 4.); c = denoise(c, al, no); c = c * .65 + r * .35 if '--half' in sys.argv else c
    if '--half' in sys.argv: t = np.asarray(c, np.float32); t = cv2.resize(t / (1 + t), None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA); c = t / (1 - np.minimum(t, .999))
    x = np.ascontiguousarray(c * 2 ** float(opt('--exposure', '0')), np.float32); cpu.applyRGB(x); cv2.imwrite(b + '.png', np.uint8(np.clip(x[..., ::-1], 0, 1) * 255 + .5)); print(os.path.basename(b), c.shape)
