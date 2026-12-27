#!/usr/bin/env python3
"""Builds one person from a small description:  python3 person.py people/NAME.json [--fast] -> $PEOPLE_OUT/NAME/ (geometry as .npz, maps as .png), read by scene.py (Blender) and game.py.
Order: bones and shape (measure.py) -> skin (skin.py) -> eyes (eyes.py) -> hair (hair.py) -> clothes (clothes.py, simulated in Blender)."""
import sys, os, json, zlib, time, numpy as np, cv2, gnm, measure, eyes, skin
OUT = os.environ.get('PEOPLE_OUT', os.path.expanduser('~/pw-characters/people'))
srgb = lambda a: np.uint8(np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-6) ** (1 / 2.4) - .055).clip(0, 1) * 255 + .5)[..., ::-1]
def normals(V, Q):
    n = np.cross(V[Q[:, 2]] - V[Q[:, 0]], V[Q[:, 3]] - V[Q[:, 1]]); N = np.zeros_like(V, dtype=np.float64)
    for k in range(4): np.add.at(N, Q[:, k], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
def figure(d):
    """Shape: the face and the build are asked for in words, counted from the average man or woman (`masculine` above or below 0); the rest is this person's own chance."""
    s = zlib.crc32(d['name'].encode()) if d.get('seed') is None else d['seed']; m = d.get('masculine', 0.); D = measure.masculine() if m else None; b, _ = measure.solve('body', measure.body_measures, d.get('build', {}), s + 1, .35); T = gnm.body()['template_vertex_positions']
    # a broad build broadens the face too: `build_in_face` says how much of that stays (1: all, as in the scans the model learned from), and the face's own wishes are solved on top of what is left
    B = gnm.shape(b)[0] - T; L0 = measure.lm(T); w = np.clip((T[:, 1] - (L0[8, 1] - .075)) / .070, 0, 1); w = (w * w * (3 - 2 * w))[:, None]; far = -(1 - d.get('build_in_face', .5)) * w * (B - B[T[:, 1] > L0[8, 1]].mean(0))
    f, _ = measure.solve('face', measure.face_measures, d.get('face', {}), s, d.get('character', .7), sculpt=B + far + (D * m if m else 0), base=D * np.clip(m, -1, 1) if m else None); c = {**f, **b}; r = np.random.default_rng(s + 2)
    for n in gnm.body()['ids']:
        if n.startswith(('teeth_', 'hand_', 'eyes_')): c[n] = float(r.normal() * (.35 if n[0] == 't' else .5 if n[0] == 'h' else .3))
    c.update(d.get('components', {})); V, J = gnm.shape(c); V = V + far; J = J.copy()
    for e in ('left_eye', 'right_eye'): J[gnm.body()['joints'].index(e)] += far[gnm.body()['G'][e] > .5].mean(0)
    if m:
        D = D * m; V = V + D; J = J.copy(); g = gnm.body()['G']
        for e in ('left_eye', 'right_eye'): J[gnm.body()['joints'].index(e)] += D[g[e] > .5].mean(0)
    for n, w in d.get('expression', {}).items(): # the face at rest is never blank: {"lid_tightener": .2, "lip_corner_puller_l": .1}; a name without a side moves both
        E = gnm.face_shapes(); V = V + w * sum(E[x] for x in ([n] if n in E else [n + '_l', n + '_r']))
    bow = d.get('lip_bow', 0.) # mm: the two peaks of the upper lip rise and the dip between them falls, the middle of the lower lip fills
    if bow:
        L = measure.lm(V); sk = gnm.body()['G']['skin_exterior'] > .5
        for i, r, mv in ((50, 4.2, (0, .9, .35)), (52, 4.2, (0, .9, .35)), (51, 2.6, (0, -.75, -.1)), (57, 7.0, (0, -.25, .35)), (49, 4., (0, -.25, 0)), (53, 4., (0, -.25, 0))): V = V + (np.exp(-(np.linalg.norm(V - L[i], axis=1) / r * 1000) ** 2) * sk)[:, None] * np.array(mv) * bow / 1000
    for n, w in {**d.get('more', {}), 'aged': d.get('more', {}).get('aged', 0.) + measure.aged(d.get('age', 30))}.items(): V = V + w * measure.more(n) if w else V
    k = d.get('height', 1.75) / (V[:, 1].max() - V[:, 1].min()); V, J = V * k, J * k; y = V[:, 1].min(); V[:, 1] -= y; J[:, 1] -= y; return V.astype(np.float64), J.astype(np.float64), k
def main():
    d = json.load(open(sys.argv[1])); fast = '--fast' in sys.argv; out = f"{OUT}/{d['name']}"; os.makedirs(out, exist_ok=True); t = time.time(); say = lambda s: print(f'{time.time() - t:6.1f}s {s}', flush=True); only = next((a[7:].split(',') for a in sys.argv if a.startswith('--only=')), None); do = lambda s: only is None or s in only
    json.dump(d, open(f'{out}/person.json', 'w')); V, J, k = figure(d); b = gnm.body(); Q, UV = b['quads'], b['quad_uvs']; N = normals(V, Q); g = b['G']; part = np.zeros(len(Q), np.int32); hv = (UV[..., 0].mean(1) < .5) & (UV[..., 1].mean(1) > .5); part[:] = 1; part[hv] = 0
    for i, n in enumerate(('eyes', 'mouth_sock', 'gums', 'tongue', 'teeth')): part[(g[n][Q] > .5).all(1)] = [9, 2, 3, 4, 5][i]
    np.savez(f'{out}/body.npz', V=V, Q=Q, UV=UV, part=part, N=N, J=J, L=measure.lm(V), scale=k); say('shape')
    if do('skin'):
        n = 2048 if fast else 4096; rng = np.random.default_rng(d.get('seed', 1) + 5)
        for p in ('head', 'body'):
            m = skin.make(V, N, d, p, n if p == 'head' else min(n, 4096), rng); cv2.imwrite(f'{out}/{p}_colour.png', srgb(m['colour'])); cv2.imwrite(f'{out}/{p}_height.png', np.uint16(np.clip(m['height'] / 4 + .5, 0, 1) * 65535)); cv2.imwrite(f'{out}/{p}_orm.png', np.uint8(np.clip(m['orm'], 0, 1) * 255 + .5)[..., ::-1]); say('skin ' + p)
    ce = J[[b['joints'].index('left_eye'), b['joints'].index('right_eye')]]; loops = eyes.lid_loops(); r = .0146 * k; rng = np.random.default_rng(d.get('seed', 1) + 9); e = d.get('eyes', {})
    if do('eyes'):
        sh, inn = eyes.eyeball(e.get('pupil', 1.75)); (TV, TQ), (CV, CQ) = eyes.tear_and_corner(V, ce, loops, r); np.savez(f'{out}/eyes.npz', shell_V=sh[0], shell_Q=sh[1], in_V=inn[0], in_Q=inn[1], in_UV=inn[2], centre=ce, scale=k / 1000, tear_V=TV, tear_Q=TQ, car_V=CV, car_Q=CQ)
        i, h = eyes.iris_map(d, rng); s = eyes.sclera_map(d, rng); cv2.imwrite(f'{out}/eye.png', srgb(np.hstack([s, i]))); cv2.imwrite(f'{out}/eye_height.png', np.uint16(np.clip(np.hstack([h * 0 + 2, h + 2]) / 5, 0, 1) * 65535)); P, R = eyes.lashes(V, ce, loops, rng, e.get('lashes', 1.0)); np.savez(f'{out}/lashes.npz', P=P, R=R * e.get('lash_weight', 1.0)); say('eyes')
    if do('hair') and os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hair.py')):
        import hair; hair.make(d, V, N, Q, out, say)
    if do('clothes'):
        import clothes; clothes.make(d, V, N, Q, J, out, say)
    if do('weave'):
        import weave; weave.make(d, V, J, out, say, fast)
if __name__ == '__main__': main()
