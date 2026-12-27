# The coast's own scanned materials (src/world/towns/coast), from Poly Haven (polyhaven.com, CC0) into assets/towns/coast/ as WebP:
#   <name>_c.webp (colour, sRGB), <name>_n.webp (normal, OpenGL; blue channel: the scan's height), <name>_arm.webp (AO, roughness, metalness)
#   python3 -I tools/textures/coast.py [name ...]      (needs Pillow)
import io, json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'towns', 'coast')
UA = {'User-Agent': 'texture-fetch/1.0'}
SETS = { # name: (Poly Haven id, pixels)
  'sand_dry': ('sand_03', 1024), 'sand_pack': ('dense_sand', 1024), 'sand_wet': ('damp_beach_sand', 1024), 'cobble': ('low_tide_rocks', 512),
  'sandstone': ('worn_rock_natural_01', 1024), 'bluff': ('sandstone_cracks', 1024), 'reef': ('seaside_rock', 1024), 'rockwhite': ('rock_boulder_dry', 512),
  'crumble': ('excavated_soil_wall', 1024), 'sand_loose': ('gravelly_sand', 1024), 'rust': ('rusty_metal_04', 1024), 'beam': ('rough_wood', 1024) } # (beam: one sawn face half a metre across, no seams: every pile, cap, stringer and plank of the piers is cut from it)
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
with ThreadPoolExecutor(4) as ex: list(ex.map(one, sys.argv[1:] or SETS))
