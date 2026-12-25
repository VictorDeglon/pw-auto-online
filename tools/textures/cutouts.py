#!/usr/bin/env python3
"""Puts the leaf cut-outs back into the scanned plants (Poly Haven, CC0).

Poly Haven's glTF downloads carry the colour picture as a JPEG and leave the cut-out map (Alpha) out, so every leaf card
came out as a solid rectangle on black. This fetches each model's Alpha map, lets the leaves' colour bleed out over the
black round them (or the smaller mips go dark at the edges), and writes one WebP with alpha beside the model, or into it.

  python3 -I tools/textures/cutouts.py <folder for downloads>
"""
import io, json, os, struct, sys, urllib.request
from PIL import Image, ImageChops, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PH = os.path.join(ROOT, 'assets/nature/polyhaven')
LOD = os.path.join(ROOT, 'assets/nature/lod')
GLTF = ['shrub_02', 'shrub_03', 'shrub_04', 'wild_rooibos_bush', 'crystalline_iceplant', 'grass_medium_01', 'grass_medium_02', 'grass_bermuda_01', 'flower_gazania', 'dry_branches_medium_01']
GLB = {'searsia_lucida': ['chap_a', 'chap_b', 'chap_c', 'chap_d'], 'searsia_burchellii': ['chapbig_small', 'chapbig_medium', 'chapbig_large']}
UA = {'User-Agent': 'asset-fetch/1.0'}


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()


def maps(name, dl, want):
    """The model's published maps at 1k: {kind: image}; none if it has no cut-out."""
    d, out = json.loads(get('https://api.polyhaven.com/files/' + name)), {}
    for kind in want:
        f = d.get(kind, {}).get('1k', {})
        e = f.get('png') or f.get('jpg')
        if not e:
            return None
        p = os.path.join(dl, name + '_' + kind + os.path.splitext(e['url'])[1])
        if not os.path.exists(p):
            open(p, 'wb').write(get(e['url']))
        out[kind] = Image.open(p)
    return out


def bleed(rgb, a):
    """Colour spread outward from the leaves, so nothing black is left under the clear part."""
    m = a.point(lambda v: 255 if v > 96 else 0)
    pre = Image.composite(rgb, Image.new('RGB', rgb.size), m)
    out, have = pre, m
    for r in (1, 2, 4, 8, 16, 32, 64):
        w = m.filter(ImageFilter.GaussianBlur(r))
        c = pre.filter(ImageFilter.GaussianBlur(r))
        px, wx = c.load(), w.load()
        fill, ok = Image.new('RGB', rgb.size), Image.new('L', rgb.size)
        fx, ox = fill.load(), ok.load()
        for y in range(rgb.size[1]):
            for x in range(rgb.size[0]):
                v = wx[x, y]
                if v > 6:
                    q = px[x, y]
                    fx[x, y] = tuple(min(255, k * 255 // v) for k in q)
                    ox[x, y] = 255
        new = ImageChops.subtract(ok, have)
        out = Image.composite(fill, out, new)
        have = ImageChops.lighter(have, ok)
    s = [sum(k * i for i, k in enumerate(c.histogram(m))) // max(1, sum(m.histogram()[1:])) for c in rgb.split()]
    return Image.composite(out, Image.new('RGB', rgb.size, tuple(s)), have)


def cover(a):
    h = a.histogram()
    return sum(h[128:]) / sum(h)


def grey(im):
    return im.convert('I').point(lambda v: v / 256).convert('L') if im.mode.startswith('I') else im.convert('L')


def main(dl):
    os.makedirs(dl, exist_ok=True)
    for n in GLTF:
        M = maps(n, dl, ['Alpha'])
        if not M:
            print(n, 'has no cut-out'); continue
        d, a = os.path.join(PH, n), grey(M['Alpha'])
        if cover(a) > 0.995:
            print(n, 'is solid'); continue
        jpg = os.path.join(d, 'textures', n + '_diff_1k.jpg')
        if not os.path.exists(jpg):
            print(n, 'already done'); continue
        rgb = Image.open(jpg).convert('RGB')
        im = bleed(rgb, a.resize(rgb.size, Image.LANCZOS)); im.putalpha(a.resize(rgb.size, Image.LANCZOS))
        out = jpg[:-4] + '.webp'; im.save(out, quality=88, alpha_quality=90, method=6, exact=True)
        g = os.path.join(d, n + '_1k.gltf'); j = json.load(open(g))
        for i in j['images']:
            if i['uri'].endswith(n + '_diff_1k.jpg'):
                i['uri'] = i['uri'][:-4] + '.webp'; i['mimeType'] = 'image/webp'
        for m in j['materials']:
            if m.get('alphaMode') != 'OPAQUE' and (m.get('alphaMode') or len(j['materials']) == 1):
                m['alphaMode'] = 'MASK'; m['alphaCutoff'] = 0.5
        json.dump(j, open(g, 'w'), indent=1); before = os.path.getsize(jpg); os.remove(jpg)
        print(n, f'cut-out {cover(a):.0%} leaf, {before // 1024} -> {os.path.getsize(out) // 1024} KB')
    for n, files in GLB.items():
        M = maps(n, dl, ['Alpha', 'Diffuse']); a = grey(M['Alpha']).resize((512, 512), Image.LANCZOS); rgb = M['Diffuse'].convert('RGB').resize((512, 512), Image.LANCZOS)
        im = bleed(rgb, a); im.putalpha(a); buf = io.BytesIO(); im.save(buf, 'WEBP', quality=88, alpha_quality=90, method=6, exact=True)
        for f in files:
            p = os.path.join(LOD, f + '.glb'); b = open(p, 'rb').read(); k = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + k]); body = b[20 + k + 8:]
            leaf = {j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source'] for m in j['materials'] if m.get('alphaMode')}
            out, off = b'', 0
            for i, v in enumerate(j['bufferViews']):
                s = body[v.get('byteOffset', 0):][:v['byteLength']]
                if any(j['images'][q].get('bufferView') == i for q in leaf):
                    s = buf.getvalue()
                v['byteOffset'], v['byteLength'] = off, len(s); s += b'\0' * (-len(s) % 4); out += s; off += len(s)
            for q in leaf:
                j['images'][q]['mimeType'] = 'image/webp'
            j['buffers'][0]['byteLength'] = len(out); J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
            open(p, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(J) + len(out)) + struct.pack('<I4s', len(J), b'JSON') + J + struct.pack('<I4s', len(out), b'BIN\0') + out)
            print(f, f'cut-out {cover(a):.0%} leaf, {len(b) // 1024} -> {(28 + len(J) + len(out)) // 1024} KB')


main(sys.argv[1])
