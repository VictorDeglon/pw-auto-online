# Puts a built person together in Blender and photographs the fixed set:
#   blender -b --factory-startup --python scene.py -- PERSON_DIR HDRI OUT_DIR [--shots front,threeq] [--light sun|shade] [--size 560x690] [--samples 48] [--threads 6] [--save x.blend] [--crop x0,x1,y0,y1 (0..1, y from below)] [--without cornea,tear: leaves these objects out, to find what causes something]
import bpy, sys, os, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import stage, bl
A = sys.argv[sys.argv.index('--') + 1:]; D, HDR, OUT = [os.path.abspath(a) for a in A[:3]]; opt = lambda n, d: A[A.index(n) + 1] if n in A else d
def dressed(D):
    """Everything in a person's folder as Blender objects; returns the points the cameras look at."""
    p = lambda f: os.path.join(D, f); z = np.load(p('body.npz')); V = bl.UP(z['V']); Q, UV, pt = z['Q'], z['UV'], z['part']; keep = pt != 9
    cl = sorted(f for f in os.listdir(D) if f.startswith('cloth_')); uv = UV.copy(); hv = pt == 0; uv[hv] = (UV[hv] - [0, .5]) * 2
    ms = [bl.skin(n, p(n + '_colour.png'), p(n + '_height.png'), p(n + '_orm.png')) for n in ('head', 'body')] + [bl.flesh('sock', (.30, .07, .06)), bl.flesh('gum', (.42, .13, .12)), bl.flesh('tongue', (.42, .16, .15)), bl.flesh('teeth', (.68, .60, .48), .18)]
    if os.path.exists(p('hide.npy')) and cl: keep &= ~np.load(p('hide.npy'))
    o = bl.mesh('body', V, Q[keep], uv=uv[keep], mats=ms, mi=pt[keep]); bl.subdivide(o, 1, 1); e = np.load(p('eyes.npz')); s = float(e['scale']); em = [bl.cornea(), bl.eye(p('eye.png'), p('eye_height.png'))]
    for c in e['centre']: bl.mesh('cornea', bl.UP(e['shell_V'] * s + c), e['shell_Q'], mats=[em[0]]); bl.mesh('iris', bl.UP(e['in_V'] * s + c), e['in_Q'], uv=e['in_UV'], mats=[em[1]])
    bl.mesh('tear', bl.UP(e['tear_V']), e['tear_Q'], mats=[bl.tear()]); bl.mesh('caruncle', bl.UP(e['car_V']), e['car_Q'], mats=[bl.flesh('car', (.50, .20, .17), .2)])
    import json; d = json.load(open(p('person.json'))) if os.path.exists(p('person.json')) else {}; h = d.get('hair', {}); mel, red, grey = h.get('melanin', .9), h.get('redness', .35), h.get('grey', 0)
    for f, m, tp in (('hair', bl.hair('hair', mel, red, .26), .45), ('brows', bl.hair('brows', min(1., mel + .10 * (mel > .5)), red * .5, .38), .25), ('lashes', bl.hair('lash', .97, .3, .3), .12), ('beard', bl.hair('beard', max(0, mel - .06), red + .1, .32), .5), ('fuzz', bl.hair('fuzz', .10, .4, .45), .5)):
        if not os.path.exists(p(f + '.npz')): continue
        c = np.load(p(f + '.npz')); P, R = c['P'], c['R']; part = grey * dict(hair=1, brows=.7, beard=1).get(f, 0); w = np.random.default_rng(8).random(len(P)) < part  # hair doesn't fade, it goes strand by strand
        for name, sel, mt in ((f, ~w, m), (f + '.grey', w, bl.hair(f + '_grey', .035, 0., .30) if w.any() else None)): sel.any() and bl.curves(name, bl.UP(P[sel].reshape(-1, 3)).reshape(P[sel].shape), R[sel], mt, tp)
    for f in cl:
        c = np.load(p(f)); n = f[6:-4]; has = os.path.exists(p(n + '_colour.png')); m = bl.cloth(n, p(n + '_colour.png'), p(n + '_height.png'), p(n + '_orm.png')) if has else bl.metal(n, dict(buckle=(.62, .56, .46), buttons=(.50, .33, .17))[n]) if n in ('buckle', 'buttons') else bl.plain(n, c['tint']); o = bl.mesh(n, bl.UP(c['V']), c['Q'], uv=c['uv'], mats=[m]); s2 = o.modifiers.new('thick', 'SOLIDIFY'); s2.thickness = .0016; s2.offset = 1; s2.use_rim = True
    L = bl.UP(z['L']); J = z['J']; mid = lambda i: L[list(i)].mean(0); return {'face': L[33] + [0, .10, .030], 'eye': mid(range(42, 48)), 'mouth': mid(range(48, 68)), 'hand': bl.UP(J[[53 - 17]])[0] if len(J) < 40 else bl.UP(J[[35, 44]]).mean(0), 'body': np.array([0, 0, V[:, 2].max() / 2]), 'chest': L[33] + [0, .10, -.10], 'feet': np.array([0, -.03, .10])}
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; light = opt('--light', 'sun'); stage.sky(sc, HDR, light); at = dressed(D); g = bpy.data.objects.get('ground'); g.location.z = float(opt('--floor', '0'))
if '--save' in A: bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(opt('--save', '')))
for o in list(bpy.data.objects):
    if o.name.split('.')[0] in opt('--without', '').split(','): bpy.data.objects.remove(o)
if '--crop' in A: r = sc.render; r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = map(float, opt('--crop', '').split(','))
w, h = map(int, opt('--size', '560x690').split('x')); stage.shoot(sc, OUT, opt('--shots', 'front,threeq').split(','), at, (w, h), int(opt('--samples', '48')), int(opt('--threads', '6')), light + '_')
