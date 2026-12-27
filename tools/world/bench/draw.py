"""Draws the job ground.mjs writes, off screen, with the software GL that comes with Mesa (libEGL, libGLESv2 through ctypes: nothing to install but Pillow)."""
import ctypes as C, json, sys, time
from PIL import Image
J = json.load(open(sys.argv[1])); E, G = C.CDLL('libEGL.so.1'), C.CDLL('libGLESv2.so.2'); P, I, F = C.c_void_p, C.c_int, C.c_float; t0 = time.time()
E.eglGetProcAddress.restype = P; E.eglGetProcAddress.argtypes = [C.c_char_p]; gd = C.CFUNCTYPE(P, I, P, P)(E.eglGetProcAddress(b'eglGetPlatformDisplayEXT')); d = P(gd(0x31DD, None, None)); a, b = I(), I()
for f, r, t in (('eglInitialize', I, [P, P, P]), ('eglBindAPI', I, [I]), ('eglChooseConfig', I, [P, P, P, I, P]), ('eglCreateContext', P, [P, P, P, P]), ('eglMakeCurrent', I, [P, P, P, P])): getattr(E, f).restype = r; getattr(E, f).argtypes = t
assert E.eglInitialize(d, C.byref(a), C.byref(b)); E.eglBindAPI(0x30A0); cfg, n = P(), I(); E.eglChooseConfig(d, (I * 5)(0x3040, 0x40, 0x3033, 1, 0x3038), C.byref(cfg), 1, C.byref(n)); ctx = P(E.eglCreateContext(d, cfg if n.value else None, None, (I * 3)(0x3098, 3, 0x3038))); assert E.eglMakeCurrent(d, None, None, ctx)
G.glGetString.restype = C.c_char_p; G.glClearColor.argtypes = [F] * 4; G.glUniform1f.argtypes = [I, F]; G.glUniform2f.argtypes = [I, F, F]; G.glUniform3f.argtypes = [I, F, F, F]; G.glUniform4f.argtypes = [I, F, F, F, F]; G.glVertexAttribPointer.argtypes = [I, I, I, I, I, P]; G.glTexParameterf.argtypes = [I, I, F]
def one(f): v = C.c_uint(); f(1, C.byref(v)); return v.value
def shader(kind, s):
    h = G.glCreateShader(kind); b = s.encode(); G.glShaderSource(h, 1, C.byref(C.c_char_p(b)), None); G.glCompileShader(h); ok = I(); G.glGetShaderiv(h, 0x8B81, C.byref(ok))
    if not ok.value: log = C.create_string_buffer(4000); G.glGetShaderInfoLog(h, 4000, None, log); print(log.value.decode()); L = s.split('\n'); import re; [print(k, L[int(k) - 1][:300]) for k in set(re.findall(r'0:(\d+)', log.value.decode()))]; sys.exit(1)
    return h
TEX = {}
def texture(u):
    k = u.get('tex') or 'px' + str(u['px'][:8])
    if k in TEX: return TEX[k]
    t = one(G.glGenTextures); G.glBindTexture(0x0DE1, t); im = Image.open(u['tex']).convert('RGBA') if 'tex' in u else Image.frombytes('RGBA', (u['w'], u['h']), bytes(int(v) for v in u['px'])); im = im.transpose(Image.FLIP_TOP_BOTTOM); G.glTexImage2D(0x0DE1, 0, 0x8C43 if u.get('srgb') else 0x8058, im.width, im.height, 0, 0x1908, 0x1401, im.tobytes()); G.glGenerateMipmap(0x0DE1)
    for p, v in ((0x2801, 0x2703), (0x2800, 0x2601), (0x2802, 0x2901), (0x2803, 0x2901)): G.glTexParameteri(0x0DE1, p, v)
    G.glTexParameterf(0x0DE1, 0x84FE, 8.0); TEX[k] = t; return t
W, H = J['W'] * J['SS'], J['H'] * J['SS']; fb, col, dep = one(G.glGenFramebuffers), one(G.glGenTextures), one(G.glGenRenderbuffers); G.glBindTexture(0x0DE1, col); G.glTexImage2D(0x0DE1, 0, 0x8058, W, H, 0, 0x1908, 0x1401, None); G.glBindRenderbuffer(0x8D41, dep); G.glRenderbufferStorage(0x8D41, 0x81A6, W, H); G.glBindFramebuffer(0x8D40, fb); G.glFramebufferTexture2D(0x8D40, 0x8CE0, 0x0DE1, col, 0); G.glFramebufferRenderbuffer(0x8D40, 0x8D00, 0x8D41, dep); G.glViewport(0, 0, W, H); G.glEnable(0x0B71)
def lum(f): # what surfaces.js avgLum() works out
    im = Image.open(f).convert('RGB').resize((16, 16), Image.BILINEAR); lin = lambda v: v / 255 / 12.92 if v / 255 <= 0.04045 else ((v / 255 + 0.055) / 1.055) ** 2.4; return max(0.05, sum(0.299 * lin(r) + 0.587 * lin(g) + 0.114 * lin(b) for r, g, b in im.getdata()) / 256)
ready = []
for D in J['draws']:
    for k, u in D['U'].items():
        if isinstance(u, dict): texture(u)
        elif u == 'lum': D['U'][k] = [lum(D['U']['map']['tex'])]
    p = G.glCreateProgram(); G.glAttachShader(p, shader(0x8B31, D['vs'])); G.glAttachShader(p, shader(0x8B30, D['fs'])); G.glLinkProgram(p); ok = I(); G.glGetProgramiv(p, 0x8B82, C.byref(ok)); assert ok.value; va = one(G.glGenVertexArrays); G.glBindVertexArray(va)
    for nm, k, s in (('position', 'p', 3), ('uv', 'uv', 2), ('color', 'c', 3), ('aNormal', 'n', 3)):
        v = one(G.glGenBuffers); G.glBindBuffer(0x8892, v); A = (F * len(D[k]))(*D[k]); G.glBufferData(0x8892, C.c_ssize_t(C.sizeof(A)), A, 0x88E4); l = G.glGetAttribLocation(p, nm.encode())
        if l >= 0: G.glEnableVertexAttribArray(l); G.glVertexAttribPointer(l, s, 0x1406, 0, 0, None)
    v = one(G.glGenBuffers); G.glBindBuffer(0x8893, v); A = (C.c_uint * len(D['i']))(*D['i']); G.glBufferData(0x8893, C.c_ssize_t(C.sizeof(A)), A, 0x88E4); ready.append((p, va, D))
print(G.glGetString(0x1F01).decode(), f'{time.time() - t0:.1f} s to set up')
def rot(m, v): return [sum(m[c * 4 + r] * v[c] for c in range(3)) for r in range(3)]
for V in J['views']:
    t1 = time.time(); G.glClearColor(0.55, 0.68, 0.85, 1.0); G.glClear(0x4100)
    for p, va, D in ready:
        G.glUseProgram(p); G.glBindVertexArray(va); loc = lambda k: G.glGetUniformLocation(p, k.encode()); G.glUniformMatrix4fv(loc('viewMatrix'), 1, 0, (F * 16)(*V['view'])); G.glUniformMatrix4fv(loc('projectionMatrix'), 1, 0, (F * 16)(*V['proj'])); G.glUniformMatrix4fv(loc('modelMatrix'), 1, 0, (F * 16)(*[float(i % 5 == 0) for i in range(16)])); G.glUniform3f(loc('cameraPosition'), *V['eye']); G.glUniform3f(loc('directionalLights[0].direction'), *rot(V['view'], J['sun'])); G.glUniform3f(loc('directionalLights[0].color'), *J['sunC']); slot = 0
        for k, u in D['U'].items():
            l = loc(k)
            if l < 0: continue
            if isinstance(u, dict): t = texture(u); G.glActiveTexture(0x84C0 + slot); G.glBindTexture(0x0DE1, t); G.glUniform1i(l, slot); slot += 1
            else: (G.glUniform1f, G.glUniform2f, G.glUniform3f, G.glUniform4f)[len(u) - 1](l, *u)
        G.glDrawElements(4, len(D['i']), 0x1405, None)
    buf = C.create_string_buffer(W * H * 4); G.glReadPixels(0, 0, W, H, 0x1908, 0x1401, buf); Image.frombytes('RGBA', (W, H), buf.raw).transpose(Image.FLIP_TOP_BOTTOM).convert('RGB').resize((J['W'], J['H']), Image.LANCZOS).save(V['out'], quality=92); print(V['out'].split('/')[-1], f'{time.time() - t1:.1f} s', 'GL error' if G.glGetError() else '')
