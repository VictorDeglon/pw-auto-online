# What the menu's picture hides behind its near palms, its hill and its house: the mountains' foot, the town and the pier go on there. plates.py fills those places with copies of what stands beside them, and that is enough while
# they are only a rim beside a trunk; from beat 8 the real street stands in front of it and one sees far more of it, and copies show. So an inpainting model (LaMa, Apache 2.0: the ONNX file of huggingface.co/Carve/LaMa-ONNX) paints them.
#   V/bin/python tools/story/film/behind.py lama_fp32.onnx build/film2/p3        (V: the Python of sharpen.py, with scipy; a minute; Z=2 plates only; what was there stays as far0.raw)
import numpy as np, sys, os, shutil
from PIL import Image
from scipy import ndimage as nd
import onnxruntime as o
W, H = 3344, 1882; P = sys.argv[2]
if not os.path.exists(P+'/far0.raw'): shutil.copy(P+'/far.raw', P+'/far0.raw')  # (as plates.py left it)
far=np.fromfile(P+'/far0.raw',np.uint8).reshape(H,W,4).copy(); src=np.asarray(Image.open('assets/ui/sunset-drive.webp').convert('RGB').resize((W,H),Image.LANCZOS)).astype(int)
# what is hidden: whatever one of the near things' plates covers, and a rim; all else is the painter's own and stays to the pixel
import json; M = json.load(open(P+'/plates.json')); near = np.zeros((H, W), bool)
for n, (x0, y0, x1, y1) in M['plates'].items():
    if n in ('far', 'dome', 'resting', 'shadow', 'heli'): continue
    w, h = M['size'][n]; a = np.fromfile(f'{P}/{n}.raw', np.uint8).reshape(h, w, 4)[..., 3]; x0, y0 = round(x0 * M['Z']), round(y0 * M['Z']); near[y0:y0+h, x0:x0+w] |= a > 5
near[846:1012, 1126:1164] = True  # (a sliver of a trunk that no plate has)
own = ~near; hole = nd.binary_dilation(near, iterations=5)
so=o.SessionOptions(); so.intra_op_num_threads=5; so.enable_cpu_mem_arena=False; S=o.InferenceSession(sys.argv[1],so,providers=['CPUExecutionProvider'])
rgb=np.where(hole[...,None],0,src).astype(np.float32); known=~hole
GAM=.55                                                           # (the model sees it as bright as a day's photo, so it knows what it is looking at)
def crop(x,y,s,which):
    global rgb,known
    c=rgb[y:y+s,x:x+s]; e=~known[y:y+s,x:x+s]; ix=nd.distance_transform_edt(e,return_distances=False,return_indices=True); c0=c; c=c[ix[0],ix[1]]; h=hole[y:y+s,x:x+s]&~known[y:y+s,x:x+s]; im=Image.fromarray((255*(c/255)**GAM).clip(0,255).astype(np.uint8)).resize((512,512),Image.LANCZOS); m=np.asarray(Image.fromarray((h*255).astype(np.uint8)).resize((512,512),Image.BILINEAR))>1; m=nd.binary_dilation(m,iterations=1)
    out=S.run(None,{'image':(np.asarray(im).astype(np.float32)/255).transpose(2,0,1)[None],'mask':m[None,None].astype(np.float32)})[0][0].transpose(1,2,0).clip(0,255).astype(np.uint8)
    q=255*(np.asarray(Image.fromarray(out).resize((s,s),Image.BICUBIC)).astype(np.float32)/255)**(1/GAM); w=nd.gaussian_filter(nd.binary_dilation(h,iterations=2).astype(np.float32),1.5)[...,None]; t=which(x,y,s)&h
    a=np.where(t,1,0)[...,None]; w=np.where(t[...,None],w,0); rgb[y:y+s,x:x+s]=c0*(1-w)+q*w; known[y:y+s,x:x+s]|=t
al=lambda x,y,s: np.ones((s,s),bool)
def inner(l=0,t=0,r=0,b=0): return lambda x,y,s: (np.arange(s)[None]>=l)&(np.arange(s)[None]<s-r)&(np.arange(s)[:,None]>=t)&(np.arange(s)[:,None]<s-b)
# from what is known outward: the town first, then leftward
crop(1300,640,760,al); crop(2040,640,760,al); crop(2584,640,760,al)
crop(960,640,760,inner(l=160)); crop(720,600,760,inner(l=160)); crop(480,560,760,inner(l=160)); crop(240,540,760,al); crop(0,540,760,al)
# above the mountains the plate's own sky is good: it stays, and the two meet softly. Under the road's height nothing shows
y=np.arange(H)[:,None]; x=np.arange(W)[None]; top=np.interp(x,[0,560,760,1100,3344],[560,640,700,760,800]); k=np.clip((y-top)/60,0,1)*np.clip((1400-y)/60,0,1)*nd.binary_dilation(near,iterations=2)*1.; k=nd.gaussian_filter(k.astype(np.float32),1.2)*np.clip((1330-y)/40,0,1)
out=far.copy(); out[...,:3]=(far[...,:3]*(1-k[...,None])+rgb*k[...,None]).clip(0,255).astype(np.uint8); out.tofile(P+'/far.raw')

