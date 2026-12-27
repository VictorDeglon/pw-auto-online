#!/usr/bin/env python3
"""Develops the studio's EXRs: denoises (Intel OIDN through the `oidn` command, when there is one) and applies Blender's AgX view.
  python3 develop.py DIR [--exposure 0.0] [--look 'AgX - Medium High Contrast']   needs numpy, OpenEXR, opencolorio, opencv"""
import sys, os, glob, subprocess, shutil, numpy as np, OpenEXR, cv2, PyOpenColorIO as ocio
D = sys.argv[1]; opt = lambda n, d: sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
CFG = os.environ.get('BLENDER_OCIO') or next(iter(glob.glob(os.path.expanduser('~/tools/blender-sid/usr/share/blender/**/config.ocio'), recursive=True)), None)
cfg = ocio.Config.CreateFromFile(CFG); vt = ocio.DisplayViewTransform(src='Linear Rec.709', display='sRGB', view='AgX')
look = opt('--look', 'AgX - Medium High Contrast'); g = ocio.LegacyViewingPipeline(); g.setDisplayViewTransform(vt); g.setLooksOverrideEnabled(True); g.setLooksOverride(look)
cpu = g.getProcessor(cfg, cfg.getCurrentContext()).getDefaultCPUProcessor(); OIDN = shutil.which('oidn') or os.path.expanduser('~/tools/bin/oidn')
def pfm(p, a):
    with open(p, 'wb') as f: f.write(b'PF\n%d %d\n-1.0\n' % (a.shape[1], a.shape[0])); f.write(np.ascontiguousarray(a[::-1], '<f4').tobytes())
def rpfm(p):
    with open(p, 'rb') as f: f.readline(); w, h = map(int, f.readline().split()); f.readline(); return np.frombuffer(f.read(), '<f4').reshape(h, w, 3)[::-1].copy()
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
    if '--raw' not in sys.argv and os.path.exists(OIDN):
        pfm(b + '.c.pfm', c); a = ['--hdr', os.path.basename(b) + '.c.pfm']
        if al is not None and no is not None: pfm(b + '.a.pfm', al); pfm(b + '.n.pfm', no); a += ['--alb', os.path.basename(b) + '.a.pfm', '--nrm', os.path.basename(b) + '.n.pfm']
        r = subprocess.run([OIDN, *a, '-o', os.path.basename(b) + '.o.pfm', '--threads', '4'], cwd=D or '.', capture_output=True, text=True)
        if os.path.exists(b + '.o.pfm'): c = rpfm(b + '.o.pfm')
        else: print('oidn', r.stdout[-300:], r.stderr[-300:])
        for e in 'cano': os.path.exists(f'{b}.{e}.pfm') and os.remove(f'{b}.{e}.pfm')
    x = np.ascontiguousarray(c * 2 ** float(opt('--exposure', '0')), np.float32); cpu.applyRGB(x); cv2.imwrite(b + '.png', np.uint8(np.clip(x[..., ::-1], 0, 1) * 255 + .5)); print(os.path.basename(b), c.shape)
