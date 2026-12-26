# bake_far.py species...: re-bake the scanned plants' far pictures (assets/nature/imp) from their near models with the game's own
# bake (speciesFrom) and crown shading (crownao.js), so near and far agree. Needs a page answering POSTed scripts on port
# 9233 with bake(name, files, cell, cols), which returns {alb, nrm: [w, h, base64 RGBA], meta}; writes veg.json too.
import json,base64,urllib.request,sys
from PIL import Image, ImageFilter
man=json.load(open('assets/nature/veg.json')); names=sys.argv[1:]
for n in names:
    s=man['species'][n]; files=[v['name'] for v in s['variants']]; cols=s['blocks'][0]
    q=urllib.request.Request('http://127.0.0.1:9233/',data=f"bake({json.dumps(n)},{json.dumps(files)},{s['cell']},{cols})".encode()); r=urllib.request.urlopen(q,timeout=280).read().decode()
    if r.startswith('ERR'): print(n,r[:400]); continue
    d=json.loads(r)
    for k,m in (('alb','RGBA'),('nrm','RGB')):
        w,h,b=d[k]; im=Image.frombytes('RGBA',(w,h),base64.b64decode(b))
        if k=='alb': # leaf colour bled out past the edges, so mips and compression don't darken them
            al=im.getchannel('A'); keep=im.copy(); keep.putalpha(al.point(lambda v:255 if v>40 else 0)); out=Image.new('RGB',(w,h),(70,84,48))
            for rad in (24,10,4,1.5):
                bl=keep.convert('RGBa').filter(ImageFilter.GaussianBlur(rad)).convert('RGBA'); out.paste(bl.convert('RGB'),(0,0),bl.getchannel('A').point(lambda v:255 if v>6 else 0))
            out.paste(im.convert('RGB'),(0,0),al.point(lambda v:255 if v>40 else 0)); out=out.convert('RGBA'); out.putalpha(al); out.save(f"assets/nature/{s['atlas']}_{k}.webp",quality=88,alpha_quality=95,method=6,exact=True)
        else: im.convert('RGB').save(f"assets/nature/{s['atlas']}_{k}.webp",quality=86,method=6)
    M=d['meta']; s['G']=M['G']; s['cell']=M['cell']; s['blocks']=M['blocks']
    for v,m in zip(s['variants'],M['variants']): v.update({k:m[k] for k in ('block','center','radius','height','width')})
    print(n,'ok',M['blocks'],[(v['name'],v['radius']) for v in s['variants']])
json.dump(man,open('assets/nature/veg.json','w'),indent=1); open('assets/nature/veg.json','a').write('\n')
