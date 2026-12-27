"""The base body: Google's GNM Body v4 (Apache 2.0), one quad mesh with skin, hands, eyes, teeth and tongue, and the OpenXR face shapes of GNM Head on the same skin.
Reads the .npz files from $PEOPLE_SRC/gnm/v4_0 (huggingface.co/google/gnm-v4). Metres, y up, the face looks along +z, the person's left is +x."""
import os, numpy as np
from functools import lru_cache
SRC = os.environ.get('PEOPLE_SRC', os.path.expanduser('~/pw-characters/sources')); LIB = os.environ.get('PEOPLE_LIB', os.path.expanduser('~/pw-characters/lib'))

@lru_cache(1)
def body():
    z = np.load(f'{SRC}/gnm/v4_0/gnm_body.npz'); B = {k: z[k] for k in z.files if k not in ('triangles', 'triangle_uvs', 'joint_regressor')}
    B['G'] = {str(n): w for n, w in zip(B['vertex_group_names'], B['vertex_groups'])}; B['ids'] = [str(n) for n in B['identity_names']]; B['joints'] = [str(n) for n in B['joint_names']]
    return B

@lru_cache(1)
def face_shapes():
    """The 68 OpenXR shapes as movements of the body's vertices: {name: [37105, 3]}. Head and body number their vertices differently: head2body.npz (match_head) pairs them."""
    if not os.path.exists(f'{LIB}/head2body.npz'): match_head()
    m = np.load(f'{LIB}/head2body.npz'); o = np.load(f'{SRC}/gnm/v4_0/gnm_openxr_head.npz'); ok = m['head'] >= 0; out = {}
    for n, d in zip(o['expression_names'], o['expression_basis']):
        a = np.zeros((37105, 3), np.float32); a[m['body'][ok]] = d[m['head'][ok]]; out[str(n)] = a
    return out

def match_head():
    """Pairs head and body vertices: the same expression basis moves both, so a vertex's row in it is its signature; what never moves is reached across the quads."""
    from scipy.spatial import cKDTree
    b = body(); h = np.load(f'{SRC}/gnm/v4_0/gnm_head.npz'); idx = np.where(b['G']['head'] > .5)[0]; n = len(idx); P = np.random.default_rng(0).normal(size=(383 * 3, 24)) / 24 ** .5
    sb, sh = b['expression_basis'][:, idx].transpose(1, 0, 2).reshape(n, -1) @ P, h['expression_basis'].transpose(1, 0, 2).reshape(n, -1) @ P
    d, j = cKDTree(sh).query(sb, k=2); good = (d[:, 0] < 1e-4) & (d[:, 1] > 5 * d[:, 0] + 2e-4); m = -np.ones(n, int); m[good] = j[good, 0]
    inv = -np.ones(37105, int); inv[idx] = np.arange(n); qb = inv[b['quads']]; qb = qb[(qb >= 0).all(1)]; qh = h['quads']; E = {}
    for f, r in enumerate(qh):
        for k in range(4): E[(r[k], r[(k + 1) % 4])] = (f, k)
    go = True
    while go:
        go = False
        for r in qb:
            mr = m[r]
            if not (mr < 0).any(): continue
            for k in range(4):
                e = E.get((mr[k], mr[(k + 1) % 4])) if mr[k] >= 0 and mr[(k + 1) % 4] >= 0 else None
                if e:
                    for s in (2, 3):
                        if m[r[(k + s) % 4]] < 0: m[r[(k + s) % 4]] = qh[e[0]][(e[1] + s) % 4]; go = True
                    break
    os.makedirs(LIB, exist_ok=True); np.savez_compressed(f'{LIB}/head2body.npz', body=idx, head=m)

def shape(coef):
    """Vertices and joints for {identity component: value in standard deviations}; skeletal ones are 'len_000'.. through the model's own correlated lengths, or a bone's name for one bone."""
    b = body(); c = np.zeros(352, np.float32); sk = np.zeros(61, np.float32)
    for k, v in coef.items():
        if k.startswith('len_'): sk[int(k[4:])] = v
        elif k.startswith('skel_'): c[b['ids'].index(k)] += v
        else: c[b['ids'].index(k)] += v
    c[:61] += sk @ b['skeletal_pca_mapping']
    return b['template_vertex_positions'] + np.tensordot(c, b['vertex_identity_basis'], 1), b['template_joint_positions'] + np.tensordot(c, b['joint_identity_basis'], 1)
