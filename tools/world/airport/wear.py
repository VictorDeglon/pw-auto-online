"""How the terminals have been used (src/world/towns/airport/age.js reads both pictures):
  assets/towns/airport/scuffs.webp   four metres of floor, repeating: red heel marks and the lines of wheels, green stains and drips, blue gum and grit
  assets/towns/airport/trod_t1.webp, trod_t2.webp   the building from above, half a metre a point: red and green where people walk (ground floor, upper floor), blue what is spilt there (both floors: the lower half is the upper floor's)
Run it after terminals.py:  python wear.py"""
import json, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter as blur
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..')); OUT = ROOT + '/assets/towns/airport'; N, M = 1024, 4.0; PX = N / M; rg = np.random.default_rng(7)

def wrapped(draw, up=2):                                                     # what runs over one edge comes in at the other
    im = Image.new('L', (N * up, N * up), 0); D = ImageDraw.Draw(im)
    def put(fn, x, y, *a):
        for ox in (-N, 0, N):
            for oy in (-N, 0, N): fn(D, (x + ox) * up, (y + oy) * up, *a)
    draw(put, up); return np.asarray(im.resize((N, N), Image.LANCZOS), np.float32) / 255
def stroke(D, x, y, pts, w, v): D.line([(x + p, y + q) for p, q in pts], fill=v, width=max(1, round(w)), joint='curve')
def scuffs(put, up):
    for _ in range(95):                                                      # a heel: a short bent smear
        L = rg.uniform(.03, .13) * PX * up; a = rg.uniform(0, 6.3); b = rg.normal(0, .5); n = 7; put(stroke, rg.uniform(0, N), rg.uniform(0, N), [(L * i / n * math.cos(a + b * i / n), L * i / n * math.sin(a + b * i / n)) for i in range(n + 1)], rg.uniform(.003, .011) * PX * up, int(rg.uniform(60, 210)))
    for _ in range(26):                                                      # the wheels of a case: two thin lines, long and nearly straight
        L = rg.uniform(.7, 2.6) * PX * up; a = rg.uniform(0, 6.3); b = rg.normal(0, .35); n = 14; x, y = rg.uniform(0, N, 2); v = int(rg.uniform(28, 85))
        for o in (-.0, rg.uniform(.16, .3) * PX * up): put(stroke, x, y, [(L * i / n * math.cos(a + b * i / n) - o * math.sin(a), L * i / n * math.sin(a + b * i / n) + o * math.cos(a)) for i in range(n + 1)], .0035 * PX * up, v)
def blob(D, x, y, r, k, v, ring): p = [(x + r * k[i] * math.cos(i / len(k) * 6.283), y + r * k[i] * math.sin(i / len(k) * 6.283)) for i in range(len(k))]; D.polygon(p, fill=v); ring and D.line(p + p[:1], fill=min(255, int(v * 1.7)), width=max(2, round(r * .06)))
def lumpy(n=28, s=.18): k = blur(rg.normal(0, 1, n), 2.2, mode='wrap'); return 1 + s * k / (abs(k).max() + 1e-6)
def stains(put, up):
    for _ in range(9): put(blob, rg.uniform(0, N), rg.uniform(0, N), rg.uniform(.09, .26) * PX * up, lumpy(s=.35), int(rg.uniform(26, 60)), False)
    for _ in range(12): put(blob, rg.uniform(0, N), rg.uniform(0, N), rg.uniform(.03, .08) * PX * up, lumpy(), int(rg.uniform(70, 130)), True)
    for _ in range(12):                                                      # a cup carried too full: a run of drops
        x, y, a = rg.uniform(0, N), rg.uniform(0, N), rg.uniform(0, 6.3)
        for i in range(int(rg.integers(4, 11))): put(blob, x + math.cos(a) * i * 11 + rg.normal(0, 5), y + math.sin(a) * i * 11 + rg.normal(0, 5), rg.uniform(.004, .013) * PX * up, lumpy(12), int(rg.uniform(90, 200)), False)
def specks(put, up):
    for _ in range(30): put(blob, rg.uniform(0, N), rg.uniform(0, N), rg.uniform(.007, .015) * PX * up, lumpy(16, .3), int(rg.uniform(120, 235)), False)
    for _ in range(420): put(blob, rg.uniform(0, N), rg.uniform(0, N), rg.uniform(.0014, .004) * PX * up, lumpy(8, .3), int(rg.uniform(60, 190)), False)
A = [wrapped(scuffs), wrapped(stains), wrapped(specks)]; A[0] = np.clip(blur(A[0], .6, mode='wrap') * (.55 + .9 * blur(rg.random((N, N)), 7, mode='wrap')), 0, 1); nz = blur(rg.random((N, N)), 9, mode='wrap'); nz = (nz - nz.min()) / np.ptp(nz); A[1] = np.clip(blur(A[1], 1.1, mode='wrap') * np.clip((nz - .28) * 3.2, .1, 1.25) + (blur(rg.random((N, N)), 60, mode='wrap') - .5) * 5 * .22, 0, 1)
Image.fromarray((np.stack(A, -1) * 255).astype(np.uint8)).save(OUT + '/scuffs.webp', quality=86, method=6); print('scuffs', [round(float(a.mean()), 3) for a in A], os.path.getsize(OUT + '/scuffs.webp') // 1024, 'KB')

FOODY = {'table': 1.6, 'table4': 1.8, 'bin': 1.0, 'stand': 1.6, 'fcount': 1.5, 'vend': 1.0, 'fountain': 1.0, 'sink': .8, 'bench2': .45, 'bench': .45, 'armchair': .5, 'charge': .8, 'urinal': .8}
for t in ('t1', 't2'):
    J = json.load(open(f'{ROOT}/data/towns/airport/{t}.json')); P = np.concatenate([np.array(q, float) for f in J['levels'] for q in f['out']] if isinstance(J['levels'][0]['out'][0][0], list) else [np.array(f['out'], float) for f in J['levels']]).reshape(-1, 2)
    k = .5; x0, z0 = np.floor(P.min(0)) - 4; W, H = (np.ceil((P.max(0) - (x0, z0) + 4) / k / 4) * 4).astype(int); L = []
    for f in J['levels']:
        T = np.zeros((H, W), np.float32); at = lambda x, z: ((x - x0) / k, (z - z0) / k)
        for q, wd in zip(f['ways'], f['wide']):
            for i in range(len(q) // 2 - 1): im = Image.new('L', (W, H), 0) if i == 0 else im; ImageDraw.Draw(im).line([at(*q[2 * i:2 * i + 2]), at(*q[2 * i + 2:2 * i + 4])], fill=255, width=max(2, round(min(wd[i], 2.6) * 1.5 / k)))
            T += np.asarray(im, np.float32) / 255
        T = np.minimum(T, 6) / 6; T = blur(T ** .5, 1.7); G = np.zeros_like(T); R = np.zeros_like(T)
        for q in f['items']:                                                 # you stand before a counter, a till, a machine; you eat and spill at the rest
            x, y = at(q[1] + math.sin(q[3]) * 1.0, q[2] + math.cos(q[3]) * 1.0); i, j = int(x), int(y)
            if q[0] in ('counter', 'desk', 'till', 'fcount', 'kiosk', 'stand', 'xray', 'atm', 'vend', 'sink') and 0 < i < W and 0 < j < H: R[j, i] += 1
            x, y = at(q[1], q[2]); i, j = int(x), int(y)
            if q[0] in FOODY and 0 < i < W and 0 < j < H: G[j, i] += FOODY[q[0]]
        for d in f['doors']: x, y = at(*d['p']); R[min(H - 1, max(0, int(y))), min(W - 1, max(0, int(x)))] += 5
        L.append((np.clip(T + blur(R, 2.2) * 9, 0, 1), np.clip(blur(G, 2.4) * 11, 0, 1)))
    im = np.zeros((H * 2, W, 3), np.uint8)
    for l, (T, G) in enumerate(L): im[H * l:H * (l + 1), :, 0] = T * 255; im[H * l:H * (l + 1), :, 2] = G * 255; im[H * l:H * (l + 1), :, 1] = blur(T, 8) * 255
    f = f'{OUT}/trod_{t}.webp'; Image.fromarray(im).save(f, quality=84, method=6); json.dump({'x': float(x0), 'z': float(z0), 'w': float(W * k), 'h': float(H * k)}, open(f'{ROOT}/data/towns/airport/trod_{t}.json', 'w')); print(t, W, H, os.path.getsize(f) // 1024, 'KB', [round(float(a.mean()), 3) for q in L for a in q])
