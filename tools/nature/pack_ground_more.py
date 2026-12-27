# More ground layers onto the packed atlases (Pillow only, under a minute):
#   python3 pack_ground_more.py <folder of <name>_d.jpg _n.jpg _h.jpg|png> <assets/nature> [crack=<folder of crack_d.ppm crack_h.pgm crack_n.ppm>]
# The cracked clay is our own (tools/nature/bake_cracks.mjs); without it the scan stands in.
# Keeps the first six layers of ground_alb.webp (colour, height in A) and ground_nrm.webp as they are and writes MORE after them.
# Prints the new layers' mean colours (linear) for MEANS in src/nature/ground.js.
import sys, json
from PIL import Image, ImageOps
raw, out = sys.argv[1], sys.argv[2]; own = dict(a.split('=', 1) for a in sys.argv[3:]); S, OLD, L = 1024, 6, Image.LANCZOS
MORE = [('crack', 'mud_cracked_dry_03'), ('stony', 'dry_ground_rocks'), ('clod', 'brown_mud_dry'), ('leaves', 'dry_decay_leaves')]  # all Poly Haven, CC0
def grey(p):
    for e in ('jpg', 'png'):
        try: i = Image.open(f'{raw}/{p}.{e}')
        except FileNotFoundError: continue
        return (i.point(lambda v: v / 256) if i.mode.startswith('I') else i).convert('L')
A, N = Image.open(out + '/ground_alb.webp').convert('RGBA'), Image.open(out + '/ground_nrm.webp').convert('RGB')
n = OLD + len(MORE); alb, nrm = Image.new('RGBA', (S, S * n)), Image.new('RGB', (S, S * n)); means = {}
alb.paste(A.crop((0, 0, S, S * OLD)), (0, 0)); nrm.paste(N.crop((0, 0, S, S * OLD)), (0, 0))
for k, (name, f) in enumerate(MORE):
    o = own.get(name); c = Image.open(f'{o}/{name}_d.ppm' if o else f'{raw}/{f}_d.jpg').convert('RGB').resize((S, S), L); hist = [ch.histogram() for ch in c.split()]; means[name] = [round(sum(q * (i / 255) ** 2.2 for i, q in enumerate(H)) / (S * S), 4) for H in hist]
    c.putalpha(Image.open(f'{o}/{name}_h.pgm').convert('L') if o else ImageOps.autocontrast(grey(f + '_h').resize((S, S), L), cutoff=0.2)); alb.paste(c, (0, (OLD + k) * S)); nrm.paste(Image.open(f'{o}/{name}_n.ppm' if o else f'{raw}/{f}_n.jpg').convert('RGB').resize((S, S), L), (0, (OLD + k) * S))
alb.save(out + '/ground_alb.webp', quality=86, method=4, exact=True, alpha_quality=80); nrm.save(out + '/ground_nrm.webp', quality=88, method=4)
print(json.dumps(means))
