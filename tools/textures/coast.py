# The coast's own scanned materials (src/world/towns/coast), from Poly Haven (polyhaven.com, CC0) into assets/towns/coast/ as WebP:
#   <name>_c.webp (colour, sRGB), <name>_n.webp (normal, OpenGL; blue channel: the scan's height), <name>_arm.webp (AO, roughness, metalness)
#   python3 -I tools/textures/coast.py [name ...]      (needs Pillow)
#   python3 -I tools/textures/coast.py --rocks DIR     the scanned rocks: their shapes into DIR (tools/world/coastrocks.mjs cuts them down), their pictures side by side into rocks_c.webp, rocks_n.webp
import io, json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'towns', 'coast')
UA = {'User-Agent': 'texture-fetch/1.0'}
SETS = { # name: (Poly Haven id, pixels)
  'sand_dry': ('sand_03', 1024), 'sand_pack': ('dense_sand', 1024), 'sand_wet': ('damp_beach_sand', 1024), 'cobble': ('low_tide_rocks', 512),
  'sandstone': ('worn_rock_natural_01', 1024), 'bluff': ('sandstone_cracks', 1024), 'reef': ('seaside_rock', 1024), 'rockwhite': ('rock_boulder_dry', 512),
  'crumble': ('excavated_soil_wall', 1024), 'strata': ('cliff_side', 1024), 'sand_loose': ('gravelly_sand', 1024), 'rust': ('rusty_metal_04', 1024), 'beam': ('rough_wood', 1024) } # (beam: one sawn face half a metre across, no seams: every pile, cap, stringer and plank of the piers is cut from it)
def get(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=120) as r: return r.read()
def one(n):
    aid, px = SETS[n]; files = json.loads(get('https://api.polyhaven.com/files/' + aid)); im = {}
    for key, k in (('Diffuse', 'c'), ('nor_gl', 'n'), ('arm', 'arm'), ('Displacement', 'h')):
        m = files.get(key)
        if not m: print(n, 'has no', key); continue
        r = m.get('1k'); u = (r.get('jpg') or r.get('png'))['url']; i = Image.open(io.BytesIO(get(u))); i = i.convert('L' if k == 'h' else 'RGB') if i.mode[0] != 'I' else i.point(lambda v: v / 256).convert('L'); im[k] = i.resize((px, px), Image.LANCZOS) if i.size[0] != px else i
    if 'h' in im: r, g, _ = im['n'].split(); im['n'] = Image.merge('RGB', (r, g, im['h']))
    for k, q in (('c', 82), ('n', 88), ('arm', 82)):
        if k in im: im[k].save(os.path.join(OUT, f'{n}_{k}.webp'), quality=q, method=6)
    print(n, aid, sum(os.path.getsize(os.path.join(OUT, f'{n}_{k}.webp')) for k in ('c', 'n', 'arm') if k in im) // 1024, 'KB')
ROCKS = ['namaqualand_boulder_02', 'namaqualand_boulder_03', 'namaqualand_boulder_04', 'namaqualand_boulder_05', 'namaqualand_boulder_06', 'namaqualand_boulders_01', 'coast_rocks_05', 'sand_rocks_small_01'] # (the same order in tools/world/coastrocks.mjs)
def rocks(d, px=512, cols=4):
    import numpy as np
    def fetch(n):
        f = json.loads(get('https://api.polyhaven.com/files/' + n))['gltf']['1k']['gltf']
        for k, u in [('m.gltf', f['url'])] + [(k, v['url']) for k, v in f['include'].items()]:
            p = os.path.join(d, n, k)
            if '..' in k or k.startswith('/'): raise ValueError(k)
            if not os.path.exists(p): os.makedirs(os.path.dirname(p), exist_ok=True); b = get(u); open(p, 'wb').write(b)
    with ThreadPoolExecutor(4) as ex: list(ex.map(fetch, ROCKS))
    rows = -(-len(ROCKS) // cols); C = Image.new('RGB', (cols * px, rows * px)); N = Image.new('RGB', C.size)
    for i, n in enumerate(ROCKS):
        im = {k: Image.open(os.path.join(d, n, 'textures', f'{n}_{k}_1k.jpg')).convert('RGB').resize((px, px), Image.LANCZOS) for k in ('diff', 'nor_gl', 'arm')}
        c = (np.asarray(im['diff'], float) / 255) ** 2.2; ao = np.asarray(im['arm'], float)[..., 0] / 255; m = np.array([c[..., k].mean() for k in range(3)]); c = c / m # its own colour out, its light and dark and a part of its hue kept: every rock's mean is the same grey, the game says which colour
        g = c.mean(axis=2, keepdims=True); c = (g + (c - g) * 0.35) * (0.45 + 0.55 * ao[..., None]); c = c / c.mean(axis=(0, 1)) * 0.25
        at = (i % cols * px, i // cols * px); C.paste(Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255).astype('uint8')), at); r, gg, _ = im['nor_gl'].split(); N.paste(Image.merge('RGB', (r, gg, Image.fromarray((ao * 255).astype('uint8')))), at)
    open(os.path.join(d, 'rocks_c.rgb'), 'wb').write(C.resize((256 * cols // 4, 256 * rows // 4), Image.BOX).tobytes()) # (for the far shapes, which carry it in their points)
    C.save(os.path.join(OUT, 'rocks_c.webp'), quality=86, method=6); N.save(os.path.join(OUT, 'rocks_n.webp'), quality=90, method=6); print('rocks', C.size, os.path.getsize(os.path.join(OUT, 'rocks_c.webp')) // 1024, os.path.getsize(os.path.join(OUT, 'rocks_n.webp')) // 1024, 'KB')
if sys.argv[1:2] == ['--rocks']: rocks(sys.argv[2])
else:
    with ThreadPoolExecutor(4) as ex: list(ex.map(one, sys.argv[1:] or SETS))
