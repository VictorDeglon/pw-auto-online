"""Intel Open Image Denoise's network in PyTorch, with its published weights (github.com/RenderKit/oidn-weights, Apache 2.0): for processors its own library does not run on.
denoise(colour, albedo, normal) -> colour; all [h, w, 3] linear."""
import os, struct, numpy as np, torch, torch.nn.functional as T
WEIGHTS = os.environ.get('OIDN_WEIGHTS', os.path.expanduser('~/pw-characters/sources/oidn-weights/rt_hdr_alb_nrm.tza'))
def tza(p):
    b = open(p, 'rb').read(); magic, ma, mi, off = struct.unpack_from('<HBBQ', b); assert magic == 0x41D7; n, = struct.unpack_from('<I', b, off); q = off + 4; W = {}
    for _ in range(n):
        l, = struct.unpack_from('<H', b, q); q += 2; name = b[q:q + l].decode(); q += l; nd = b[q]; q += 1; sh = struct.unpack_from(f'<{nd}I', b, q); q += 4 * nd + nd; dt = chr(b[q]); q += 1; o, = struct.unpack_from('<Q', b, q); q += 8; W[name] = torch.from_numpy(np.frombuffer(b, '<f2' if dt == 'h' else '<f4', int(np.prod(sh)), o).reshape(sh).astype(np.float32))
    return W
A, B, CC, D, E_, F_, G = 1.41283765e+03, 1.64593172e+00, 4.31384981e-01, -2.94139609e-03, 1.92653254e-01, 6.26026094e-03, 9.98620152e-01; Y0, Y1, X0, X1 = 1.57945760e-06, 3.22087631e-02, 2.23151711e-03, 3.70974749e-01
fwd = lambda y: np.where(y <= Y0, A * y, np.where(y <= Y1, B * np.maximum(y, 1e-30) ** CC + D, E_ * np.log(y + F_) + G)); inv = lambda x: np.where(x <= X0, x / A, np.where(x <= X1, (np.maximum(x - D, 0) / B) ** (1 / CC), np.exp((x - G) / E_) - F_)); TOP = float(fwd(np.array(65504.)))
def denoise(c, al, no, threads=4):
    torch.set_num_threads(threads); W = tza(WEIGHTS); c = np.nan_to_num(np.maximum(c, 0)).astype(np.float64); h, w = c.shape[:2]; lum = (c @ [.212671, .715160, .072169])[:h // 16 * 16, :w // 16 * 16].reshape(h // 16, 16, w // 16, 16).mean((1, 3)); lum = lum[lum > 1e-8]; k = .18 / np.exp2(np.log2(lum).mean()) if lum.size else 1.
    x = np.concatenate([fwd(c * k) / TOP, np.clip(al, 0, 1), np.clip(no, -1, 1) * .5 + .5], -1).astype(np.float32); ph, pw = -h % 16, -w % 16; x = np.pad(x, ((0, ph), (0, pw), (0, 0)), mode='edge'); x = torch.from_numpy(x).permute(2, 0, 1)[None]; f = lambda n, v, act=True: (lambda o: T.relu(o) if act else o)(T.conv2d(v, W[n + '.weight'], W[n + '.bias'], padding=1)); up = lambda v: T.interpolate(v, scale_factor=2, mode='nearest'); pool = lambda v: T.max_pool2d(v, 2)
    with torch.no_grad():
        p1 = pool(f('enc_conv1', f('enc_conv0', x))); p2 = pool(f('enc_conv2', p1)); p3 = pool(f('enc_conv3', p2)); p4 = pool(f('enc_conv4', p3)); y = f('enc_conv5b', f('enc_conv5a', p4)); y = f('dec_conv4b', f('dec_conv4a', torch.cat([up(y), p3], 1))); y = f('dec_conv3b', f('dec_conv3a', torch.cat([up(y), p2], 1))); y = f('dec_conv2b', f('dec_conv2a', torch.cat([up(y), p1], 1))); y = f('dec_conv1b', f('dec_conv1a', torch.cat([up(y), x], 1))); y = f('dec_conv0', y, False)
    return np.maximum(inv(np.clip(y[0].permute(1, 2, 0).numpy()[:h, :w].astype(np.float64), 0, None) * TOP) / k, 0).astype(np.float32)
