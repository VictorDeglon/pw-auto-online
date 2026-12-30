"""Free scans for the airport: about seventy CC0 models from Poly Haven made into props that share one picture.
  python -I tools/world/airport/models/scans.py DIR [--fetch]     DIR: where the downloads are kept (outside the repo); --fetch gets what is missing (170 MB)
Wants numpy, scipy, pillow and node; about four minutes and 800 MB. TABLE below says what each model is, which way it is turned and what is left out of it. Writes
  assets/towns/airport/props_a_c.webp   colour, with 60 % of the model's own shade in it; 4096 x 2048, every texture a block on multiples of 32 px, 8 px of bleed round it
  assets/towns/airport/props_a_n.webp   red, green: normal (OpenGL: green is up the picture), blue: roughness
  build/airport/models/scans.json, scans.bin   the meshes: metres, y up, standing on y = 0, front to +z; wall things have their back at z = 0
      [{ name, what, wall, alpha, size [w, h, d], author, url, lods: [{ v, i, at }] }], at byte `at`: position 3f, normal 3f, uv 2f (v down), metal f, then index u32
  tools/world/airport/models/SCANS.md   who made what
Leaves are cut to their outline and doubled, front and back, as is every open sheet: nothing here needs alpha or double-sided drawing."""
import hashlib, io, json, os, re, subprocess, sys, urllib.request
os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')                          # small products: more threads only wait for each other
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter, uniform_filter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(HERE + '/../../../..'); AW, AH, CELL, PAD = 4096, 2048, 32, 8
ALPHA = {'anthurium_botany_01': ['Alpha'], 'calathea_orbifolia_01': ['Alpha'], 'potted_plant_01': ['leaves_alpha'], 'potted_plant_02': ['leaves_alpha'], 'pachira_aquatica_01': ['leaves_alpha'],
  'boombox': ['speakers_opacity'], 'wine_bottles_01': ['label_intertwine_01_alpha', 'label_ftero_vinea_01_alpha', 'label_ftero_vinea_02_alpha', 'label_clearwater_crystals_01_alpha']}

# ---- the models. what: in plain words. tri: triangles of the near mesh. turn, lay: degrees about y, then before that about x. k: scale. px: more or fewer pixels than its size would get.
# far: least triangles of the far mesh. bend: how much a bent normal counts, where not WN. drop: node or material names left out. rid(lo, hi, r): loose pieces left out by their box and thickness. split: name's ending -> (what, nodes, tri). fix: a function that changes parts or materials.
def shut(parts, mats, d):                                                     # the till's drawer pushed in
    for p in parts:
        if 'drawer' in p['name']: p['P'][:, 2] -= .18
def spokes(parts, mats, d):                                                   # eighty triangles each, and the first thing to vanish: three-sided wires instead, kept as they are ('hold')
    p = parts[0]; c = pieces(p['P'], p['I']); n = np.bincount(c); P, N, U, I = [], [], [], []; gone = []
    for k in np.nonzero(n == 80)[0]:
        t = p['I'][c == k]; v = p['P'][t].reshape(-1, 3); m = v.mean(0); a = np.linalg.svd(v - m, full_matrices=False)[2]; q = (v - m) @ a[0]
        if np.ptp(q) < .2 or thick(p['P'][t]) > .004: continue
        gone.append(k); b, e = a[1], np.cross(a[0], a[1]); o = len(P)
        for j in range(3): r = b * np.cos(j * 2.0944) + e * np.sin(j * 2.0944); P += [m + a[0] * q.min() + r * .0018, m + a[0] * q.max() + r * .0018]; N += [r, r]; U += [np.median(p['UV'][t], (0, 1))] * 2; x, y = o + j * 2, o + (j + 1) % 3 * 2; I += [(x, y, x + 1), (y, y + 1, x + 1)]
    p['I'] = p['I'][~np.isin(c, gone)]; parts.append(dict(name='spokes', mat=p['mat'], P=np.array(P, 'f4'), N=np.array(N, 'f4'), UV=np.array(U, 'f4'), I=np.array(I), hold=1)); assert len(gone) > 20, len(gone)
def tea(parts, mats, d):                                                      # the cup on its saucer
    for p in parts:
        if 'saucer_circular_04' in p['name']: p['P'][:, 2] += .25
        if 'cup_small_01' in p['name']: p['P'][:, 1] += .006
def pens(parts, mats, d):                                                     # five in the cup, the rest side by side on the table
    cup = next(p for p in parts if 'pencilcup' in p['name'])['P']; c = (cup.max(0) + cup.min(0)) / 2; c[1] = cup[:, 1].min(); stand = {'pencil_new_a': (20, 17), 'pencil_new_b': (95, 21), 'pencil_used': (165, 19), 'pen_blue': (235, 16), 'pen_red': (310, 20)}; row = 0
    for p in [p for p in parts if 'pencilcup' not in p['name']]:
        q = {**p, 'P': p['P'].copy(), 'N': p['N'].copy(), 'name': 'row_' + p['name']}; q['P'] -= [0, q['P'][:, 1].min(), 0]; w = np.ptp(q['P'][:, 2]); q['P'][:, 0] -= (q['P'][:, 0].max() + q['P'][:, 0].min()) / 2 + .006 * (-1) ** len(parts); q['P'][:, 2] += row + w / 2 - (q['P'][:, 2].max() + q['P'][:, 2].min()) / 2; row += w + .007; parts.append(q)
        s = next((v for k, v in stand.items() if k in p['name']), None)
        if not s: p['name'] = 'none'; continue
        a, t = np.radians(s); P = p['P'] - p['P'].mean(0); P[:, 0] -= P[:, 0].min(); u = np.array([np.sin(t) * np.cos(a), np.cos(t), np.sin(t) * np.sin(a)]); e = np.cross(u, [0, 1, 0]); e /= np.linalg.norm(e); R = np.stack([u, e, np.cross(u, e)])
        p['P'] = (P @ R + c + [-.012 * np.cos(a) - .008 * np.sin(a), .004, -.012 * np.sin(a) + .008 * np.cos(a)]).astype('f4'); p['N'] = p['N'] @ R
def dirt(at):                                                                 # thousands of pebbles seen from above: a lumpy disc with their picture on it
    def fix(parts, mats, d):
        src = [p for p in parts if at in p['name']]; m = mats[src[0]['mat']]; n = 192; T = {k: np.asarray(Image.open(m[k]).convert('RGB'), 'f4') for k in ('diff', 'mr', 'nor')}; S = [scatter(p, 9e-7, 3) for p in src]
        P, N, U = (np.concatenate([s[k] for s in S]) for k in range(3)); lo, hi = P.min(0), P.max(0); r = max(hi[0] - lo[0], hi[2] - lo[2]) / 2; c = (lo + hi) / 2; ij = np.clip(((P[:, [2, 0]] - c[[2, 0]]) / r * .5 + .5) * n, 0, n - 1).astype(int)
        o = np.argsort(P[:, 1]); top = np.full(n * n, -1); top[ij[o, 0] * n + ij[o, 1]] = o; near = distance_transform_edt((top < 0).reshape(n, n), return_distances=False, return_indices=True); top = top.reshape(n, n)[tuple(near)]
        h, w = T['diff'].shape[:2]; y, x = (U[top, 1] % 1 * h).astype(int) % h, (U[top, 0] % 1 * w).astype(int) % w; D = {k: Image.fromarray(T[k][y, x].astype('u1')) for k in ('diff', 'mr')}; q = N[top]; D['nor'] = Image.fromarray(((np.stack([q[..., 0], -q[..., 2], np.abs(q[..., 1])], -1) * .5 + .5) * 255).astype('u1'))
        for k, v in D.items(): v.save(f'{d}/{at}_{k}_arm_.png')
        H = gaussian_filter(P[top, 1], 3); rings = 7; g = [(0, 0)] + [(i / rings, j / 18 * 2 * np.pi) for i in range(1, rings + 1) for j in range(18)]; uv = np.array([(.5 + .497 * a * np.cos(b), .5 + .497 * a * np.sin(b)) for a, b in g]); ix = (uv * n).astype(int).clip(0, n - 1)
        V = np.stack([c[0] + (uv[:, 0] - .5) * 2 * r, H[ix[:, 1], ix[:, 0]], c[2] + (uv[:, 1] - .5) * 2 * r], 1); I = [(0, 1 + (j + 1) % 18, 1 + j) for j in range(18)]
        for i in range(rings - 1):
            for j in range(18): a, b = 1 + i * 18 + j, 1 + i * 18 + (j + 1) % 18; I += [(a, b, a + 18), (b, b + 18, a + 18)]
        parts[:] = [p for p in parts if at not in p['name']]; mats.append(dict(m, name=at, **{k: f'{d}/{at}_{k}_arm_.png' for k in D})); parts.append(dict(name=at, mat=len(mats) - 1, P=V.astype('f4'), N=np.tile(np.array([0, 1, 0], 'f4'), (len(V), 1)), UV=uv.astype('f4'), I=np.array(I)))
    return fix
def grille(parts, mats, d):                                                   # the holes in front of the loudspeakers: dark, not open
    m = next(m for m in mats if 'speakers' in m['name']); a = np.asarray(Image.open(re.sub('diff', 'opacity', m['diff'])).convert('L'), 'f4')[..., None] / 255; Image.fromarray((np.asarray(Image.open(m['diff']).convert('RGB')) * (.15 + .85 * a)).astype('u1')).save(d + '/grille.png'); m['diff'] = d + '/grille.png'
def brush(parts, mats, d):                                                    # six hundred cards of bristles: one block with their picture on its sides
    p = next(p for p in parts if 'bristles' in mats[p['mat']]['name']); lo, hi = p['P'].min(0), p['P'].max(0); u0, u1 = p['UV'].min(0) + .004, p['UV'].max(0) - .004; c = (lo + hi) / 2; h = (hi - lo) / 2; P, N, U, I = [], [], [], []; mats[p['mat']]['mode'] = 'OPAQUE'
    for ax, s in ((2, 1), (2, -1), (0, 1), (0, -1)):
        n = np.eye(3)[ax] * s; t = np.cross([0, 1, 0], n); L = abs(t @ h); k = max(1, round(L * 2 / .1))
        for i in range(k):
            for (a, b) in ((0, 0), (1, 0), (1, 1), (0, 1)): f = 1 if b else .8; P.append(c + n * h * f + t * h * f * ((i + a) / k * 2 - 1) + np.array([0, h[1] * (b * 2 - 1), 0])); N.append(n); U.append((u0[0] + (u1[0] - u0[0]) * (a if i % 2 else 1 - a), u1[1] - (u1[1] - u0[1]) * b))
            q = len(P) - 4; I += [(q, q + 1, q + 2), (q, q + 2, q + 3)]
    p.update(P=np.array(P, 'f4'), N=np.array(N, 'f4'), UV=np.array(U, 'f4'), I=np.array(I))
GLASS = {'glass_orange': (22, 7, 8), 'glass_yellow': (98, 94, 40), 'glass_clear': (52, 10, 12), 'glass_green': (30, 40, 16)}   # as full bottles look on a shelf
def wine(parts, mats, d):                                                     # solid bottles, their labels laid on the glass
    whole = np.asarray(Image.open(mats[0]['diff']).convert('RGB'), 'f4').copy(); h, w = whole.shape[:2]; of = {}
    for k, m in enumerate(mats):
        tint = next((v for g, v in GLASS.items() if g in m['name']), None)
        if tint: whole[drawn([p for p in parts if p['mat'] == k], w, h)] = tint; of.update({p['name']: tint for p in parts if p['mat'] == k})
        for p in parts if tint else ():
            if p['mat'] == k:                                                 # no inner wall; and the glass stays behind its label and foil when both lose triangles
                V = p['P'][p['I']]; q = V.mean(1) - (p['P'].max(0) + p['P'].min(0)) / 2; n = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]); p['I'] = p['I'][q[:, 0] * n[:, 0] + q[:, 2] * n[:, 2] > -.1 * np.hypot(q[:, 0], q[:, 2]) * np.linalg.norm(n, axis=1)]; p['P'] -= p['N'] * .001
    Image.fromarray(whole.astype('u1')).save(d + '/glass.png')
    for k, m in enumerate(mats):
        if '_label_' in (m['diff'] or ''):
            f = lambda s: np.asarray(Image.open(re.sub('diff', s, m['diff'])).convert('RGB'), 'f4'); a = f('alpha') / 255; who = next(p['name'] for p in parts if p['mat'] == k); tag = f'{d}/label{k}'
            Image.fromarray((f('diff') * a + np.array(of[who]) * (1 - a)).astype('u1')).save(tag + '_diff.png'); Image.fromarray((f('arm') * a + np.array([255, 28, 0]) * (1 - a)).astype('u1')).save(tag + '_rough.png'); m.update(diff=tag + '_diff.png', mr=tag + '_rough.png')
        elif m['diff']: m['diff'] = d + '/glass.png'
        m['mode'] = 'OPAQUE'

TABLE = {
  'WetFloorSign_01': dict(what='wet floor sign', px=1.5), 'wheelchair_01': dict(what='wheelchair', px=1.2, tri=4200, far=1200, fix=spokes),
  'korean_fire_extinguisher_01': dict(what='fire extinguisher', wall=1, tri=2000, px=1.2, drop='_glass', rid=lambda lo, hi, r: lo[1] < .05),
  'security_camera_01': dict(what='security camera, round lens, on its bracket', wall=1, tri=1500, far=600), 'security_camera_02': dict(what='security camera, square front, on its bracket', wall=1, tri=1500, far=600),
  'metal_trash_can': dict(what='galvanised trash can with its lid leaning on it', drop='_rust'), 'trashbag': dict(what='full black trash bag', tri=1500), 'cardboard_box_01': dict(what='taped cardboard box', tri=1200, px=1.1),
  'vintage_suitcase': dict(tri=2000, far=500, px=1.3, split={'a': ('old plain suitcase', 'case_01'), 'b': ('old suitcase covered in travel stickers', 'case_02')}),
  'hand_truck': dict(what='hand truck', px=.8), 'tool_cart': dict(what='tool cart with two drawers', far=700), 'ladder_sectioned_01': dict(what='long ladder in three sections, upright', far=800), 'standing_chalkboard_01': dict(what='standing chalkboard, blank', tri=1200),
  'potted_plant_01': dict(what='geranium in a clay pot', tri=5000, px=1.2, plant=1, fix=dirt('potted_plant_01_pebbles')), 'potted_plant_02': dict(what='caladium in a round clay pot', tri=5000, px=1.2, plant=1, fix=dirt('potted_plant_02_dirt')), 'potted_plant_04': dict(what='small haworthia in a white pot', tri=2500, px=1.2),
  'pachira_aquatica_01': dict(tri=5000, px=1.1, plant=1, split={'a': ('money tree with a thick trunk, no pot', '_a$'), 'b': ('young money tree, no pot', '_b$', 3000), 'c': ('bushy money tree, no pot', '_c$'), 'd': ('tall money tree, no pot', '_d$')}),
  'anthurium_botany_01': dict(px=1.3, plant=1, split={'a': ('big anthurium, no pot', '_a$', 4500), 'b': ('anthurium, no pot', '_b$', 4500), 'c': ('anthurium, no pot', '_c$', 3000), 'd': ('small anthurium, no pot', '_d$', 3000), 'e': ('small anthurium, no pot', '_e$', 2000), 'f': ('small anthurium, no pot', '_f$', 2000)}),
  'calathea_orbifolia_01': dict(px=1.3, plant=1, split={'a': ('calathea, no pot', '_a$', 4000), 'b': ('calathea, no pot', '_b$', 2500), 'c': ('calathea, no pot', '_c$', 2500), 'd': ('small calathea, no pot', '_d$', 1500), 'e': ('small calathea, no pot', '_e$', 1500)}),
  'planter_box_01': dict(what='empty planter of boards', tri=1500, far=600, px=.9), 'planter_box_02': dict(what='long empty planter of boards', tri=1500, far=600, px=.9), 'planter_box_03': dict(what='empty planter of boards on legs', tri=1500, far=600, px=.9),
  'modern_arm_chair_01': dict(what='armchair, black leather and oak'), 'mid_century_lounge_chair': dict(what='swivel lounge chair, brown leather in a wooden shell'), 'sofa_02': dict(what='small buttoned sofa, black leather', tri=2700), 'sofa_03': dict(what='three-seat sofa, carved wood and cushions', tri=3500, drop='_fringe'),
  'Ottoman_01': dict(what='leather footstool', tri=1500), 'coffee_table_round_01': dict(what='round marble coffee table', tri=2000, px=.8), 'modern_coffee_table_01': dict(what='coffee table, stone and oak', tri=1000, turn=90, px=.9), 'modern_coffee_table_02': dict(what='low dark coffee table with a lattice in it', px=.9),
  'side_table_01': dict(what='oak side table with two shelves', tri=1000, px=.8), 'side_table_tall_01': dict(what='tall thin plant table', tri=2000, px=.8), 'dining_chair_02': dict(what='buttoned dining chair, brown leather'), 'bar_chair_round_01': dict(what='round wooden bar stool'),
  'CashRegister_01': dict(what='old cash register', far=800, px=1.2, fix=shut), 'CoffeeCart_01': dict(what='coffee cart with machine, pots, cups and tins', tri=5000, far=1200, px=1.3, rid=lambda lo, hi, r: lo[0] < -.9),
  'binder_notebook': dict(tri=1200, split={'a': ('leather notebook, open', 'notebook$'), 'b': ('leather notebook, closed', 'closed')}), 'clipboard': dict(what='empty clipboard', tri=1000), 'postcard_set_01': dict(what='twenty postcards on a wall', wall=1, tri=800, px=1.7),
  'book_encyclopedia_set_01': dict(what='row of twenty old encyclopedias', tri=3000, far=900, px=1.1), 'rubber_duck_toy': dict(what='rubber duck', tri=1200), 'croissant': dict(what='croissant', tri=700), 'carrot_cake': dict(what='carrot ring cake', tri=1200), 'strawberry_chocolate_cake': dict(what='strawberry chocolate cake', tri=1500, px=1.1),
  'tea_set_01': dict(fix=tea, far=400, px=2.4, split={'a': ('china teapot', 'teapot', 1200), 'b': ('china cup on its saucer', 'cup_small_01|saucer_circular_04', 900), 'c': ('china sugar bowl', 'sugar', 1200), 'd': ('china plate', 'plate_large_circular', 300)}),
  'wine_bottles_01': dict(fix=wine, far=500, drop='01_wine_', px=1.2, split={'a': ('red wine bottle', 'bordeaux', 900), 'b': ('white wine bottle', 'alsace', 900), 'c': ('red wine bottle, round shoulders', 'burgundy', 900), 'd': ('champagne bottle', 'champagne', 1000)}),
  'plastic_thermos': dict(what='thermos flask', tri=1200), 'steel_frame_shelves_01': dict(what='steel and wood shelves, empty', k=.1, tri=1500, px=.8), 'wall_clock': dict(what='wall clock, hands at ten past ten', wall=1, tri=1200, far=500, drop='_glass'), 'fire_alarm': dict(what='fire alarm pull', wall=1, tri=1500, far=700, px=1.8),
  'medical_box': dict(what='green first aid box, its lid to the front', wall=1, tri=1200, lay=-90, turn=180, px=1.1), 'plastic_crate_01': dict(what='red plastic crate', px=1.3, tri=7500, bend=.002, far=1500), 'plastic_broom': dict(what='broom, its handle leaning back', tri=1200, fix=brush), 'dustpan': dict(what='dustpan', tri=900),
  'multi_cleaner_5_litre': dict(what='five litre can of cleaner', tri=1200, px=1.2), 'all_purpose_cleaner': dict(what='bottle of cleaner', tri=1200, px=1.2), 'industrial_storage_cart': dict(what='old green steel cart with a cupboard', tri=3500), 'lifebuoy': dict(what='lifebuoy', wall=1, tri=1800), 'life_jacket': dict(what='orange life jacket', wall=1, tri=2000),
  'classic_laptop': dict(what='old laptop, open', tri=2800, far=700, px=1.1), 'throw_pillows_01': dict(tri=900, split={'a': ('zigzag cushion, tipped on a corner', 'pillow01'), 'b': ('zigzag cushion, sitting', 'pillow02')}), 'korean_public_payphone_01': dict(what='public payphone', wall=1, tri=3500, px=1.6),
  'bronze_whale_statue': dict(what='bronze whale on a foot', tri=2500), 'bronze_ray_statue': dict(what='bronze manta ray on a plinth', tri=1800), 'bronze_shark_statue': dict(what='bronze shark on a plinth', tri=2500), 'dutch_ship_medium': dict(what='model of a Dutch sailing ship, broadside, no ropes', tri=6000, far=1500, k=1 / 24, px=1.3, rid=lambda lo, hi, r: r < .06 or max(hi - lo) < .5),
  'marble_bust_01': dict(what='marble bust of a Roman'), 'magnifying_glass_01': dict(what='magnifying glass lying flat, no lens', tri=700, lay=-90, drop='_lense'), 'binoculars': dict(what='binoculars with a strap', tri=2200, far=600, drop='_glass'), 'Megaphone_01': dict(what='megaphone, no cord', tri=1800, far=500, turn=90, rid=lambda lo, hi, r: lo[0] < -.14 and hi[0] > .13 or lo[1] < -.18), 'boombox': dict(what='boombox', tri=1500, fix=grille),
  'gamepad': dict(what='game controller, no cable', tri=1000, rid=lambda lo, hi, r: lo[0] < -.1), 'digital_wrist_watch': dict(what='steel digital watch lying open', tri=2000, far=600, px=1.3, drop='_glass'),
  'stationery_supplies': dict(fix=pens, px=1.1, split={'a': ('steel cup of pens and pencils', '^stationery_supplies_pen', 1200), 'b': ('pens, pencils and an eraser side by side', '^row_', 1000)}),
  'office_notepads': dict(px=.8, split={'a': ('yellow notepad', 'yellow_pad'), 'b': ('stack of white paper', 'a4_stack'), 'c': ('stack of note cards', 'note_stack'), 'd': ('yellow sticky notes', 'sticky_stack'), 'e': ('loose yellow sheet', 'yellow_sheet'), 'f': ('loose white sheet', 'a4_a')}),
  'industrial_pastic_container': dict(what='blue plastic tote, its lids open', turn=-90, tri=2500, far=600), 'plastic_container': dict(what='black storage box with a red lid', tri=2000)}

# ---- reading
CT = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def load(path):                                                               # glTF: parts in world space, and materials
    g = json.load(open(path)); d = os.path.dirname(path); B = [open(os.path.join(d, b['uri']), 'rb').read() for b in g['buffers']]; parts = []
    def A(k): a = g['accessors'][k]; v = g['bufferViews'][a['bufferView']]; t = np.dtype(CT[a['componentType']]); n = NC[a['type']]; return np.ndarray((a['count'], n), t, B[v['buffer']], v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride', t.itemsize * n), t.itemsize)).copy()
    def walk(k, M):
        n = g['nodes'][k]; x, y, z, w = n.get('rotation', (0, 0, 0, 1)); L = np.eye(4); L[:3, 3] = n.get('translation', (0, 0, 0)); assert 'matrix' not in n, path
        L[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(n.get('scale', (1, 1, 1))); M = M @ L
        for p in g['meshes'][n['mesh']]['primitives'] if 'mesh' in n else ():
            a = p['attributes']; I = A(p['indices']).reshape(-1, 3).astype(np.int64); I = I if np.linalg.det(M[:3, :3]) > 0 else I[:, ::-1]
            parts.append(dict(name=n.get('name', ''), mat=p.get('material', 0), P=(A(a['POSITION']) @ M[:3, :3].T + M[:3, 3]).astype('f4'), N=unit(A(a['NORMAL']) @ np.linalg.inv(M[:3, :3])), UV=A(a['TEXCOORD_0']), I=I))
        for c in n.get('children', ()): walk(c, M)
    for r in g['scenes'][g.get('scene', 0)]['nodes']: walk(r, np.eye(4))
    def T(t): return t and os.path.join(d, g['images'][g['textures'][t['index']]['source']]['uri'])
    return parts, [dict(name=m['name'], diff=T(p.get('baseColorTexture')), mr=T(p.get('metallicRoughnessTexture')), nor=T(m.get('normalTexture')), col=p.get('baseColorFactor', [1] * 4)[:3], metal=p.get('metallicFactor', 1), rough=p.get('roughnessFactor', 1), mode=m.get('alphaMode', 'OPAQUE')) for m in g['materials'] for p in [m['pbrMetallicRoughness']]]
def unit(v): return (v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)).astype('f4')
def pieces(P, I): _, w = np.unique(np.round(P, 6), axis=0, return_inverse=True); J = w.ravel()[I]; n = w.max() + 1; return connected_components(coo_matrix((np.ones(len(J) * 2), (np.r_[J[:, 0], J[:, 1]], np.r_[J[:, 1], J[:, 2]])), (n, n)), False)[1][J[:, 0]]
def thick(V): V = V - V.mean((0, 1)); f = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]); return abs((V[:, 0] * f).sum()) / 3 / max(np.linalg.norm(f, axis=1).sum() / 2, 1e-12)   # of a rope: its radius
def scatter(p, area, most=40):                                                # points strewn over the triangles: position, normal, uv, triangle
    V = p['P'][p['I']]; f = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]); n = np.clip(np.ceil(np.linalg.norm(f, axis=1) / 2 / area), 1, most * 100).astype(int); t = np.repeat(np.arange(len(V)), n); r = np.random.default_rng(1).random((len(t), 2)); r = np.where(r.sum(1, keepdims=True) > 1, 1 - r, r); w = np.c_[1 - r.sum(1), r].astype('f4')[..., None]
    return (V[t] * w).sum(1), unit((p['N'][p['I']][t] * w).sum(1)), (p['UV'][p['I']][t] * w).sum(1), t, unit(f)[t]
def drawn(parts, w, h):                                                       # which texels the triangles use
    im = Image.new('1', (w, h)); D = ImageDraw.Draw(im)
    for p in parts:
        for t in (p['UV'][p['I']] * [w, h]).round(1).tolist(): D.polygon([tuple(q) for q in t], fill=1, outline=1)
    return np.asarray(im)

# ---- shaping
def looked(m, wall, plant):                                                          # from all round: pieces nobody sees go, sheets seen from behind get a back
    ext = np.ptp(m['P'], 0).max(); G = 200; c = pieces(m['P'], m['I']); k = c.max() + 1; Q, _, _, t, F = scatter(m, (ext / G) ** 2 / 6); c_ = c[t]; front, back = np.zeros(k), np.zeros(k); eps = ext / G * 1.6; Q = (Q - (m['P'].max(0) + m['P'].min(0)) / 2).astype('f4'); F = F.astype('f4')
    for el in (-55, -25, 0, 25, 50, 80) if wall else (-30, -10, 10, 35, 70) if plant else (2, 12, 25, 45, 75):
        for az in range(-80, 81, 32) if wall else range(0, 360, 36):
            e, a = np.radians((el, az)); d = np.array([np.cos(e) * np.sin(a), np.sin(e), np.cos(e) * np.cos(a)], 'f4'); r = np.array([np.cos(a), 0, -np.sin(a)], 'f4'); q = np.cross(d, r); px = ((Q @ np.c_[r, q]) / ext * G * .57 + G / 2).astype(int).clip(0, G - 1); px = px[:, 1] * G + px[:, 0]; z = Q @ d; f = F @ d > 0
            zf = np.full(G * G, -1e9, 'f4'); zb = zf.copy(); np.maximum.at(zf, px[f], z[f]); np.maximum.at(zb, px[~f], z[~f]); front += np.bincount(c_[f & (z > np.maximum(zf, zb)[px] - eps)], minlength=k); back += np.bincount(c_[~f & (z > zf[px] + eps) & (z > zb[px] - eps)], minlength=k)
    n = np.bincount(c_, minlength=k); s = back / np.maximum(front + back, 1); V = m['P'][m['I']]; f = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]); at = np.stack([np.bincount(c, V[..., q].mean(1), k) for q in range(3)], 1) / np.maximum(np.bincount(c, minlength=k), 1)[:, None]
    area = np.bincount(c, np.linalg.norm(f, axis=1), k); shut = np.linalg.norm([np.bincount(c, f[:, q], k) for q in range(3)], axis=0) < .01 * area; vol = np.bincount(c, ((V[:, 0] - at[c]) * f).sum(1), k) / 3; inside_out = shut & (vol < 0) & (vol > -area / 2 * eps)   # only straps, tubes and the like, too thin for the looking above to tell
    return c, (front + back) > n * .02, s > .04, (s > .9) | inside_out
def weld(P, N, U, M, I): K = np.c_[np.round(P * 1e5), np.round(N * 500), np.round(U * 2e4), M].astype(np.int64)[I.ravel()]; _, f, w = np.unique(K, axis=0, return_index=True, return_inverse=True); f = I.ravel()[f]; return P[f], N[f], U[f], M[f], w.reshape(-1, 3)
def creased(p):                                                               # far meshes: a normal off a rounded edge that is gone makes a board look like a log, so the faces say it, smooth up to 45 degrees
    f = np.repeat(np.cross(p[1::3] - p[::3], p[2::3] - p[::3]), 3, 0); u = unit(f); w = np.unique(np.round(p, 5), axis=0, return_inverse=True)[1].ravel(); a, b = np.nonzero(w[:, None] == w); k = (u[a] * u[b]).sum(1) > .7; n = np.zeros_like(p); np.add.at(n, a[k], f[b[k]]); return unit(n)
def simplify(P, A, w, I, hold, targets, tmp):
    with open(tmp + '/in.bin', 'wb') as f: [f.write(np.asarray(a, t).tobytes()) for a, t in ((  [len(P), A.shape[1], I.size, len(targets)], 'i4'), (np.array(targets) * 3, 'i4'), (P, 'f4'), (A, 'f4'), (w, 'f4'), (I, 'u4'), (hold, 'u1'))]
    subprocess.run(['node', HERE + '/scans.mjs', tmp + '/in.bin', tmp + '/out.bin'], check=True); o = np.fromfile(tmp + '/out.bin', 'u4'); r = []
    for _ in targets: r.append(o[1:1 + o[0]].reshape(-1, 3).astype(np.int64)); o = o[1 + o[0]:]
    return r
WN, WU = .06, .5                                                              # how much a bent normal and a slid texture count beside a moved surface
def shape(parts, t, tri, tmp):                                                # one prop: its near and far mesh, still with the model's own uv
    P = np.concatenate([p['P'] for p in parts]) * t.get('k', 1); N = np.concatenate([p['N'] for p in parts]); U = np.concatenate([p['UV'] for p in parts]); M = np.concatenate([np.full(len(p['P']), p['mat'] + 100 * p.get('hold', 0)) for p in parts]); o = np.cumsum([0] + [len(p['P']) for p in parts]); I = np.concatenate([p['I'] + a for p, a in zip(parts, o)])
    for deg, a, b in ((t.get('lay', 0), 1, 2), (t.get('turn', 0), 2, 0)):
        c, s = np.cos(np.radians(deg)), np.sin(np.radians(deg)); R = np.eye(3); R[a, a] = R[b, b] = c; R[a, b] = -s; R[b, a] = s; P = P @ R.T; N = N @ R.T
    P, N, U, M, I = weld(P.astype('f4'), N, U, M, I); V = P[I]; ok = np.linalg.norm(np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]), axis=1) > 1e-12; I = I[ok]
    c, seen, two, wrong = looked(dict(P=P, N=N, UV=U, I=I), t.get('wall'), t.get('plant')); two = two & ~wrong; vc = np.zeros(len(P), int); vc[I] = c[:, None]
    fl = wrong[c]; I[fl] = I[fl][:, ::-1]; V = P[I]; N[(np.bincount(c, (N[I].sum(1) * np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0])).sum(1), len(seen)) < 0)[vc]] *= -1; I = I[seen[c]]; lo, hi = P[I].min((0, 1)), P[I].max((0, 1)); P = P - [(lo[0] + hi[0]) / 2, lo[1], lo[2] if t.get('wall') else (lo[2] + hi[2]) / 2]; V = P[I]; u = U[I]; ar = np.linalg.norm(np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]), axis=1).sum(); e = u[:, 1:] - u[:, :1]; au = np.abs(e[:, 0, 0] * e[:, 1, 1] - e[:, 0, 1] * e[:, 1, 0]).sum(); dens = (ar / max(au, 1e-9)) ** .5; ext = np.ptp(P, 0).max()
    share = two[vc[I[:, 0]]].mean(); A = np.c_[N, U * dens / ext, M % 100 * 10.]; w = [t.get('bend', WN * (.5 if t.get('plant') else 1))] * 3 + [WU] * 2 + [1]; lods = []
    for _ in range(3):                                                        # the doubled share grows as the rest thins out
        near = min(int(tri / (1 + share)), len(I)); two_ = simplify(P, A, w, I, M >= 100, [near, min(near, max(t.get('far', 400), int(near * .15)))], tmp); share = two[vc[two_[0][:, 0]]].mean()
        if len(two_[0]) * (1 + share) < tri * 1.05: break
    for J in two_:
        dbl = two[vc[J[:, 0]]]; p, n, u, m = (x[J.ravel()] for x in (P, N, U, M)); far = len(lods) and not t.get('plant')
        p, n, u, m, i = weld(p, creased(p) if far else n, u, m, np.arange(len(p)).reshape(-1, 3)); b, inv = np.unique(i[dbl], return_inverse=True); j = np.r_[np.arange(len(p)), b]
        lods.append(dict(P=p[j], N=np.r_[n, -n[b]], U=u[j], M=m[j] % 100, I=np.concatenate([i, inv.reshape(-1, 3)[:, ::-1] + len(p)])))
    return lods, dens, dict(parts=int(c.max() + 1), unseen=int((~seen).sum()), doubled=int(two.sum()), turned=int(wrong.sum()), raw=len(ok))

# ---- the picture
def pack(sizes):                                                              # tallest first, first free place, in cells of 32 px
    W, H = AW // CELL, AH // CELL; full = np.zeros((H, W), bool); at = {}
    for k, (w, h) in sorted(sizes.items(), key=lambda s: (-s[1][1], -s[1][0], s[0])):
        S = np.pad(full.astype(int).cumsum(0).cumsum(1), ((1, 0), (1, 0))); free = np.argwhere(S[h:, w:] - S[:-h, w:] - S[h:, :-w] + S[:-h, :-w] == 0) if w <= W and h <= H else ()
        if not len(free): return None
        y, x = free[0]; full[y:y + h, x:x + w] = True; at[k] = (int(x), int(y), w, h)
    return at, full.mean()
def textures(b):                                                              # colour with shade, normal and roughness, metal; unused texels take their nearest used neighbour
    m = b['mat']
    if not m['diff']: return [np.tile(np.array(c, 'f4'), (32, 32, 1)) for c in ([255 * v ** (1 / 2.2) for v in m['col']], [128, 128, 255 * m['rough']], [m['metal']])]
    c = np.asarray(Image.open(m['diff']).convert('RGB'), 'f4'); h, w = c.shape[:2]; read = lambda p: np.asarray(Image.open(p).convert('RGB').resize((w, h), Image.BOX), 'f4'); r = read(m['mr']) if m['mr'] else np.full((h, w, 3), 255, 'f4'); n = read(m['nor']) if m['nor'] else np.tile(np.array([128, 128, 255], 'f4'), (h, w, 1))
    use, a = b['use'], b.get('alpha'); ao = r[..., :1] / 255 if '_arm_' in (m['mr'] or '') and r[..., 0][use].mean() > 60 else 1.; c = c * (.4 + .6 * ao); nr = np.dstack([n[..., :2], r[..., 1] * m['rough']])   # some files carry a black shade channel: none, then; a = b.get('alpha')
    if a: use = use & (np.asarray(Image.open(a).convert('L').resize((w, h), Image.BOX)) > 150)
    near = tuple(distance_transform_edt(~use, return_distances=False, return_indices=True)); return c[near], nr[near], (r[..., 2:] / 255 * m['metal'])[near]
def cut(img, box, w, h):                                                      # the used part of a texture, w x h px of it and PAD px more all round
    H, W = img.shape[:2]; x0, y0, x1, y1 = box[0] * W, box[1] * H, box[2] * W, box[3] * H; sx, sy = (x1 - x0) / (w - 2 * PAD), (y1 - y0) / (h - 2 * PAD); e = 64; big = np.pad(img, ((e, e), (e, e), (0, 0)), 'edge'); B = (x0 - PAD * sx + e, y0 - PAD * sy + e, x1 + PAD * sx + e, y1 + PAD * sy + e); lim = (big.shape[1], big.shape[0]); B = tuple(min(max(v, 0), lim[i % 2]) for i, v in enumerate(B))
    return np.dstack([np.asarray(Image.fromarray(big[..., k]).resize((w, h), Image.BOX if min(sx, sy) >= 1 else Image.BILINEAR, box=B)) for k in range(img.shape[2])])

def get(u): return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'asset-fetch'}), timeout=60).read()
def fetch(top):
    if not os.path.exists(top + '/models.json'): open(top + '/models.json', 'wb').write(get('https://api.polyhaven.com/assets?t=models'))
    for i in TABLE:
        d = f'{top}/dl/{i}'; f = json.loads(get('https://api.polyhaven.com/files/' + i)); g = f['gltf']['1k']['gltf']; al = [f[k]['1k']['jpg'] for k in ALPHA.get(i, ())]
        for rel, e in [(i + '.gltf', g), *g['include'].items(), *(('textures/' + e['url'].split('/')[-1], e) for e in al)]:
            p = os.path.normpath(f'{d}/{rel}'); assert p.startswith(os.path.normpath(d) + os.sep) and e['url'].startswith('https://dl.polyhaven.org/'), rel
            if os.path.exists(p) and os.path.getsize(p) == e['size']: continue
            b = get(e['url']); assert hashlib.md5(b).hexdigest() == e['md5'], rel; os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'wb').write(b)

def main(top):
    '--fetch' in sys.argv and fetch(top); info = json.load(open(top + '/models.json')); tmp = top + '/work'; os.makedirs(tmp, exist_ok=True); props, blocks = [], {}
    for i, t in TABLE.items():
        d = f'{tmp}/{i}'; os.makedirs(d, exist_ok=True); parts, mats = load(f'{top}/dl/{i}/{i}.gltf'); drop = t.get('drop'); parts = [p for p in parts if not (drop and re.search(drop, p['name'] + ' ' + mats[p['mat']]['name']))]
        for p in parts:                                                       # every triangle's uv into the first tile; ropes that repeat their texture take one spot of it
            u = p['UV'][p['I']]; u = u - np.floor(u.mean(1, keepdims=True)); bad = (u.min((1, 2)) < -.07) | (u.max((1, 2)) > 1.07)
            if bad.any(): b = np.isin(pieces(p['P'], p['I']), np.unique(pieces(p['P'], p['I'])[bad])); u[b] = np.median(p['UV'][p['I']][b] % 1, (0, 1)) + (u[b] % 1 - .5) * .02
            p.update(P=p['P'][p['I']].reshape(-1, 3), N=p['N'][p['I']].reshape(-1, 3), UV=u.reshape(-1, 2).clip(0, 1).astype('f4'), I=np.arange(len(u) * 3).reshape(-1, 3))
            if 'rid' in t: c = pieces(p['P'], p['I']); p['I'] = p['I'][~np.isin(c, [k for k in range(c.max() + 1) for v in [p['P'][p['I'][c == k]]] if t['rid'](v.min((0, 1)), v.max((0, 1)), thick(v))])]
        parts = [p for p in parts if len(p['I'])]; t.get('fix', lambda *a: 0)(parts, mats, d); dens = {}
        for end, s in t.get('split', {'': (t.get('what'), '')}).items():
            q = [p for p in parts if re.search(s[1], p['name'])]; assert q, (i, end); lods, k, note = shape(q, t, s[2] if len(s) > 2 else t.get('tri', 3000), tmp); P = lods[0]['P']; size = np.ptp(P, 0); a = info[i]
            for m in {p['mat'] for p in q}: dens[m] = max(dens.get(m, 0), k)
            props.append(dict(name=i + ('_' + end if end else ''), id=i, what=s[0], wall=bool(t.get('wall')), alpha=False, size=[round(float(v), 3) for v in size], author=', '.join(a['authors']), url='https://polyhaven.com/a/' + i, lods=lods))
            print(props[-1]['name'], props[-1]['size'], [len(x['I']) for x in lods], note, flush=True); assert .03 < size.max() < 3 and size[1] < 2.3, props[-1]['size']
        for m in dens:                                                        # one block for every picture in use
            M = mats[m]; key = (i, M['diff'] or M['name']); u = [x for p in parts if p['mat'] == m for x in [dict(UV=p['UV'], I=p['I'])]]; b = blocks.setdefault(key, dict(mat=M, px=0, uses=[], box=[9, 9, -9, -9])); al = M['diff'] and re.sub('diff', 'alpha', M['diff']) if M['mode'] == 'MASK' or 'leaves' in M['name'] else None
            v = np.concatenate([x['UV'][x['I'].ravel()] for x in u]); b['box'] = [min(b['box'][0], v[:, 0].min()), min(b['box'][1], v[:, 1].min()), max(b['box'][2], v[:, 0].max()), max(b['box'][3], v[:, 1].max())]; b['px'] = max(b['px'], 330 * dens[m] ** .5 * t.get('px', 1)); b['alpha'] = al if al and os.path.exists(al) else None
            if M['diff']: w, h = Image.open(M['diff']).size; k = drawn(u, w, h); b['use'] = k | b['use'] if 'use' in b else k
            for p in props:
                if p['id'] == i: p.setdefault('key', {})[m] = key
    for b in blocks.values(): b['use'] = np.packbits(b['use'], axis=1) if 'use' in b else None
    lo, hi, best = .3, 3., None                                               # as large as the picture holds
    for _ in range(14):
        g = (lo + hi) / 2; r = pack({k: (1, 1) if not b['mat']['diff'] else tuple(max(2, min(32, round(((b['box'][j + 2] - b['box'][j]) * min(b['px'] * g, 1024) + 2 * PAD) / CELL))) for j in (0, 1)) for k, b in blocks.items()}); lo, hi = (g, hi) if r else (lo, g); best = r or best
    at, fill = best; C = np.full((AH, AW, 3), 128, 'u1'); N = np.full((AH, AW, 3), 128, 'u1'); print(len(blocks), 'blocks, scale %.2f, %.0f %% full' % (lo, fill * 100))
    for k, b in blocks.items():
        x, y, w, h = (v * CELL for v in at[k]); b['use'] = b['use'] is not None and np.unpackbits(b['use'], axis=1).astype(bool); c, n, me = textures(b); W, H = c.shape[1], c.shape[0]
        for img, out in ((c, C), (n, N)): out[y:y + h, x:x + w] = np.clip(np.round(cut(img, b['box'], w, h)), 0, 255)
        b['metal'] = uniform_filter(me[..., 0], 5); b['use'] = None; x0, y0, x1, y1 = b['box']; b['map'] = ((x + PAD) / AW, (y + PAD) / AH, (w - 2 * PAD) / max(x1 - x0, 1e-6) / AW, (h - 2 * PAD) / max(y1 - y0, 1e-6) / AH); b['at'] = (x, y, w, h)
    out, rows = io.BytesIO(), []
    for p in props:
        L = []
        for l in p['lods']:
            uv = np.zeros_like(l['U']); me = np.zeros(len(uv), 'f4')
            for m in np.unique(l['M']):
                b = blocks[p['key'][m]]; s = l['M'] == m; u = l['U'][s]; H, W = b['metal'].shape; me[s] = b['metal'][(u[:, 1] * H).astype(int).clip(0, H - 1), (u[:, 0] * W).astype(int).clip(0, W - 1)]; a = b['map']; uv[s] = (u - b['box'][:2]) * [a[2], a[3]] + [a[0], a[1]]; x, y, w, h = b['at']; px = uv[s] * [AW, AH]
                assert (px >= [x + PAD - .01, y + PAD - .01]).all() and (px <= [x + w - PAD + .01, y + h - PAD + .01]).all(), p['name']
            assert all(np.isfinite(v).all() for v in (l['P'], l['N'], uv, me)) and l['I'].min() >= 0 and l['I'].max() < len(uv) and abs(l['P'][:, 1].min()) < (.06 if L else .02), (p['name'], len(L), l['P'][:, 1].min())
            L.append(dict(v=len(uv), i=int(l['I'].size), at=out.tell())); [out.write(np.asarray(v, y).tobytes()) for v, y in ((l['P'], '<f4'), (unit(l['N']), '<f4'), (uv, '<f4'), (me, '<f4'), (l['I'], '<u4'))]
        rows.append({k: p[k] for k in ('name', 'what', 'wall', 'alpha', 'size', 'author', 'url')} | dict(lods=L))
    open(OUT + '/scans.bin', 'wb').write(out.getbuffer()); json.dump(rows, open(OUT + '/scans.json', 'w'), indent=0, ensure_ascii=False)
    for a, n, q in ((C, 'c', 88), (N, 'n', 92)): Image.fromarray(a).save(f'{ROOT}/assets/towns/airport/props_a_{n}.webp', quality=q, method=6, use_sharp_yuv=True); print(n, os.path.getsize(f'{ROOT}/assets/towns/airport/props_a_{n}.webp') // 1024, 'KB')
    done = [i for i in TABLE if any(p['id'] == i for p in props)]; open(HERE + '/SCANS.md', 'w').write('# Scans among the airport\'s props\n\nModels by Poly Haven (https://polyhaven.com), all CC0 (public domain). `scans.py` makes them smaller, puts their textures into `assets/towns/airport/props_a_c.webp` and `props_a_n.webp`, and wrote this list.\n\n| Model | Author | Link | Licence |\n|---|---|---|---|\n' + ''.join(f"| {info[i]['name']} | {', '.join(info[i]['authors'])} | https://polyhaven.com/a/{i} | CC0 |\n" for i in done))
    print(len(props), 'props,', sum(r['lods'][0]['i'] for r in rows) // 3, 'triangles near,', sum(r['lods'][1]['i'] for r in rows) // 3, 'far,', os.path.getsize(OUT + '/scans.bin') // 1024, 'KB')
OUT = ROOT + '/build/airport/models'
if __name__ == '__main__': os.makedirs(OUT, exist_ok=True); main(os.path.abspath(sys.argv[1]))
