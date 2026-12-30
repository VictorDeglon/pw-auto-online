#!/usr/bin/env python3
"""The menu's picture at four times its size, so the film can go near it: Real-ESRGAN x4plus (BSD-3; a 67 MB file, not kept here), a tile at a time.
  python3 -m venv V; V/bin/pip install onnxruntime numpy pillow
  V/bin/python tools/story/film/sharpen.py MODEL.onnx OUT_DIR PART OF      (as many parts at once as the machine likes; a part that is stopped goes on where it was)
  V/bin/python tools/story/film/sharpen.py --join OUT_DIR PICTURE.png
Every tile is drawn with 12 pixels of what's round it, and its colours are held to the picture's own (sharper, never another colour)."""
import sys, os, numpy as np
from PIL import Image
SRC = 'assets/ui/sunset-drive.webp'; T, M = 128, 12; S = T - 2 * M
im = np.asarray(Image.open(SRC).convert('RGB'), np.float32) / 255; H, W = im.shape[:2]; P = np.pad(im, ((M, T), (M, T), (0, 0)), 'reflect'); tiles = [(y, x) for y in range(0, H, S) for x in range(0, W, S)]
if sys.argv[1] == '--join':
    D, out = sys.argv[2:4]; big = np.zeros((H * 4, W * 4, 3), np.float32)
    for i, (y, x) in enumerate(tiles):
        q = np.load(f'{D}/{i:03d}.npy').astype(np.float32) / 255; q = q[M * 4:-M * 4, M * 4:-M * 4]; h, w = min(S * 4, H * 4 - y * 4), min(S * 4, W * 4 - x * 4); big[y * 4:y * 4 + h, x * 4:x * 4 + w] = q[:h, :w]
    big = np.clip(big, 0, 1); small = big.reshape(H, 4, W, 4, 3).mean((1, 3)); d = im - small  # what it changed, seen from afar: taken back
    up = np.stack([np.asarray(Image.fromarray(d[..., c]).resize((W * 4, H * 4), Image.BICUBIC)) for c in range(3)], -1); big = np.clip(big + up, 0, 1)
    print('off by', round(float(np.abs(d).mean() * 255), 2), 'of 255 before, after', round(float(np.abs(im - big.reshape(H, 4, W, 4, 3).mean((1, 3))).mean() * 255), 2)); Image.fromarray((big * 255 + 0.5).astype(np.uint8)).save(out)
else:
    import onnxruntime as o; D, part, of = sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); os.makedirs(D, exist_ok=True); so = o.SessionOptions(); so.intra_op_num_threads = 4; so.enable_cpu_mem_arena = False; net = o.InferenceSession(sys.argv[1], so); n = net.get_inputs()[0].name
    for i in range(part, len(tiles), of):
        f = f'{D}/{i:03d}.npy'
        if os.path.exists(f): continue
        y, x = tiles[i]; r = net.run(None, {n: P[y:y + T, x:x + T].transpose(2, 0, 1)[None]})[0][0]; np.save(f, (np.clip(r, 0, 1) * 255 + 0.5).astype(np.uint8).transpose(1, 2, 0)); print(i, 'of', len(tiles), flush=True)
