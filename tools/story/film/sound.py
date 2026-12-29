#!/usr/bin/env python3
"""The film's sound, made here from nothing but arithmetic: an instrumental of our own at 138 a minute in F minor, and the noises of what is seen.
  node tools/story/film/clips.mjs DIR; python3 tools/story/film/sound.py DIR OUT.wav [--music] [--noise]
Beats are the film's (cut.js). No voice, no sample, nothing borrowed: the guns are the game's own (src/audio/guns.js)."""
import sys, numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve
SR = 48000; BPM = 138; B = 60 / BPM; BEATS = 34; LEN = BEATS * B + 1.6; N = int(LEN * SR); D = sys.argv[1]; STEPS = sys.argv[sys.argv.index('--steps') + 1].split(',') if '--steps' in sys.argv else []; R = np.random.default_rng(7)
at = lambda k: k * B
def bp(x, lo=None, hi=None, o=2):
    if lo and hi: s = butter(o, [lo, hi], 'band', fs=SR, output='sos')
    elif lo: s = butter(o, lo, 'high', fs=SR, output='sos')
    else: s = butter(o, hi, 'low', fs=SR, output='sos')
    return sosfilt(s, x)
def noise(n): return R.standard_normal(n)
def T(d): return np.arange(int(d * SR)) / SR
class Mix:
    def __init__(s): s.x = np.zeros((2, N))
    def add(s, sig, t, g=1.0, pan=0.0):
        i = int(round(t * SR)); sig = np.atleast_2d(sig)
        if sig.shape[0] == 1: a = (pan + 1) * np.pi / 4; sig = np.vstack([sig[0] * np.cos(a), sig[0] * np.sin(a)]) * 1.2
        if i < 0: sig = sig[:, -i:]; i = 0
        n = min(sig.shape[1], N - i)
        if n > 0: s.x[:, i:i + n] += sig[:, :n] * g
def hz(m): return 440 * 2 ** ((m - 69) / 12)
# ------------------------------------------------------------------ the track
def kick(): t = T(0.42); f = 46 + 150 * np.exp(-t * 38) + 40 * np.exp(-t * 9); return np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7.5) * 2.4) + bp(noise(len(t)), 2500) * np.exp(-t * 420) * 0.35
def clap():
    t = T(0.34); e = sum(np.where(t >= d, np.exp(-(t - d) * 190), 0) for d in (0, .011, .021)) * .6 + np.where(t >= .029, np.exp(-(t - .029) * 21), 0); return bp(noise(len(t)), 850, 5200) * e * 0.9 + bp(noise(len(t)), 5000) * e * 0.22
def snare(): t = T(0.26); return np.sin(2 * np.pi * (188 + 60 * np.exp(-t * 60)) * t) * np.exp(-t * 24) * .6 + bp(noise(len(t)), 1500, 9000) * np.exp(-t * 19) * .75
def hat(d=0.045, g=1): t = T(d * 4); return bp(noise(len(t)), 7600) * np.exp(-t / d) * .42 * g
def e808(m, d, to=None, drive=2.6):
    t = T(d); f = np.full(len(t), hz(m)); 
    if to is not None: s = np.clip((t - d * 0.45) / (d * 0.3), 0, 1); f = hz(m + (to - m) * s * s * (3 - 2 * s))
    ph = 2 * np.pi * np.cumsum(f * (1 + 1.6 * np.exp(-t * 55))) / SR; e = np.minimum(1, t * 400) * np.exp(-t * 1.15) * np.clip((d - t) * 28, 0, 1); return np.tanh((np.sin(ph) + .18 * np.sin(2 * ph)) * e * drive) * .8
def brass(ms, d, bright=1.0):
    t = T(d); o = np.zeros((2, len(t)))
    for m in ms:
        for i, det in enumerate((-.09, -.035, .03, .085)):
            ph = (hz(m + det) * t + R.random()) % 1; saw = 2 * ph - 1; o[i % 2] += saw; o[1 - i % 2] += saw * .35
    e = np.minimum(1, t / .012) * (0.55 + .45 * np.exp(-t * 9)) * np.clip((d - t) * 22, 0, 1); out = np.zeros_like(o)
    for c in (0, 1): a = bp(o[c], None, 900 * bright); b = bp(o[c], None, 4200 * bright); w = np.exp(-t * 7); out[c] = a * (1 - w) + b * w
    return np.tanh(out * e * .32) * .9
def pluck(m, d=1.1, bend=0.0, mute=False): # a baritone guitar through a spring: two strings, picked near the bridge, a slow shake
    n = int(d * SR); f = hz(m); p = SR / f; k = int(p); buf = bp(noise(k + 8), 200)[8:]; buf -= buf.mean(); y = np.zeros(n + k + 2); y[:k] = buf - np.roll(buf, k // 7) * .8; a = .9965 if not mute else .955
    fr = p - k
    for i in range(k + 1, n + k): y[i] += a * ((1 - fr) * (y[i - k] * .62 + y[i - k - 1] * .38) + fr * (y[i - k - 1] * .62 + y[max(0, i - k - 2)] * .38)) if i > k + 2 else 0
    y = y[k:k + n]; t = T(d)[:n]; trem = 1 + .22 * np.sin(2 * np.pi * 6.1 * t) * np.clip(t * 5 - .4, 0, 1); 
    if bend: idx = np.clip(np.cumsum(2 ** (bend * np.clip(t / .16, 0, 1) / 12 - bend / 12)), 0, n - 1); y = np.interp(idx, np.arange(n), y)
    return np.tanh(bp(y, 90, 5200) * trem * 2.3) * .8
def whistle(m, d, frm=None):
    t = T(d); f = hz(m) * (1 + .011 * np.sin(2 * np.pi * 5.4 * t) * np.clip(t * 3 - .3, 0, 1)); 
    if frm: f = f * 2 ** ((frm - m) / 12 * np.exp(-t * 26))
    ph = 2 * np.pi * np.cumsum(f) / SR; e = np.clip(t * 22, 0, 1) * np.clip((d - t) * 11, 0, 1); return (np.sin(ph) + .05 * np.sin(2 * ph) + bp(noise(len(t)), 1500, 5200) * .035) * e * .5
def hall(d=1.9, dark=5200):
    t = T(d); return np.vstack([bp(noise(len(t)), 220, dark) * np.exp(-t * 3.4) * np.clip(t * 90, 0, 1) for _ in (0, 1)]) * .035
def sweep(d, a, b, q=.5):
    t = T(d); n = len(t); x = noise(n); o = np.zeros(n); W = 2048; w = np.hanning(W)
    for i in range(0, n - W, W // 2): f = a * (b / a) ** (i / n); o[i:i + W] += sosfilt(butter(2, [f * (1 - q * .5), min(f * (1 + q * .5), 22000)], 'band', fs=SR, output='sos'), x[i:i + W]) * w
    return o
def track():
    dr, bs, ml, fx = Mix(), Mix(), Mix(), Mix(); F1, C2 = 29, 36 # F1 = 43.65 Hz
    # 0-4: a low F, a reversed breath, two plucks of the guitar: something is about to go
    t = T(at(4)); dron = (np.sin(2 * np.pi * hz(29) * t) + .5 * np.sin(2 * np.pi * hz(41.02) * t)) * np.clip(t / 1.2, 0, 1); fx.add(np.tanh(dron * 1.2) * .3, 0); u = sweep(at(2.6), 300, 9000); fx.add(u * np.linspace(0, 1, len(u)) ** 2.4 * 1.1, at(1.4))
    for k, m, b in ((0.0, 53, 0), (1.0, 56, 0), (2.0, 60, 1.0), (3.0, 63, 0), (3.5, 65, 0)): ml.add(pluck(m - 12, 1.3, b), at(k), .62, -.2)
    for i in range(8): dr.add(snare(), at(3 + i / 8), .10 + .05 * i, 0)
    def groove(a, b, fill=True):
        base = int(a); k = a
        while k < b - 1e-6:
            q = (k - base) % 8
            for s in (0, 1.5, 3.5, 4.5, 6): # where the kick falls in two bars
                if abs(q - s) < 1e-6: dr.add(kick(), at(k), .95)
            if abs(q % 4 - 2) < 1e-6: dr.add(clap(), at(k), .85); dr.add(snare(), at(k), .28)
            k += .5
        k = a
        while k < b - 1e-6:
            q = (k - base) % 4; trip = 3.0 <= q < 3.5
            for j in ((0, 1 / 6, 1 / 3) if trip else (0, .25)): dr.add(hat(.028 if not (q % 1 == .5 and j == 0) else .09), at(k + j), .5 + .35 * (j == 0), .25 * np.sin(k * 2.3))
            k += .5
    groove(4, 15.5)
    for k, m, d, to in ((4, 29, 1.4, None), (5.5, 29, 1.9, 32), (7.5, 24, .5, None), (8, 25, 1.4, None), (9.5, 25, 2.4, 27), (12, 29, 1.4, None), (13.5, 32, 1.9, 29), (15.5, 24, .5, None)): bs.add(e808(m, at(d), to), at(k), .82)
    for k, c, d in ((4, (53, 56, 60, 65), .55), (5.5, (53, 56, 60), .22), (6.5, (56, 60, 63), .3), (8, (49, 53, 56, 61), .55), (9.5, (49, 53, 56), .22), (10.5, (51, 55, 58), .3), (11.5, (51, 55, 58, 63), .22), (12, (53, 56, 60, 65), .6), (14, (56, 60, 63), .3)): ml.add(brass(c, at(d) + .1), at(k), .5)
    for k, m, d, b in ((4.5, 65, 1, 0), (5, 68, .5, 0), (5.5, 72, 1.6, 1), (7, 70, .5, 0), (7.5, 68, .5, 0), (8.5, 65, 1, 0), (9, 68, .5, 0), (9.5, 73, 1.5, 1), (11, 72, .5, 0), (11.5, 68, .5, 0), (12.5, 65, 2.6, 1)): ml.add(pluck(m - 12, at(d) + .5, b), at(k), .7, .22)
    # 16-20: the door: the street goes, a room: a kick far off, the whistle, a finger on dead strings
    for k, m, f, d in ((16.0, 77, None, .95), (17, 80, 77, .45), (17.5, 84, 80, 1.3), (19, 82, 84, .45), (19.5, 80, 82, .5)): ml.add(whistle(m, at(d)), at(k), .34, -.1)
    for k in (16, 17.5, 19): bs.add(e808(29 if k < 19 else 24, at(1.3), None, 1.5), at(k), .5)
    for i in range(16): ml.add(pluck(41 if i % 8 < 6 else 44, .16, 0, True), at(16 + i / 4), .3 + .12 * (i % 4 == 0), .3)
    for k in (17, 19): dr.add(hat(.1), at(k), .4)
    u = sweep(at(1.5), 500, 7000); fx.add(u * np.linspace(0, 1, len(u)) ** 2.6, at(19.5)); 
    # 20-24: nothing but the shots on 21 21.5 22: the drums are the gun. A hit under each
    for k in (21, 21.5, 22): bs.add(e808(29, at(.5 if k < 22 else 1.8), None if k < 22 else 17, 3), at(k), .8); dr.add(kick(), at(k), .8)
    ml.add(pluck(53, 1.6, 1), at(22.5), .6, -.2); ml.add(pluck(60, 1.2, 0), at(23), .5, .2)
    for i in range(6): dr.add(snare(), at(23.25 + i / 8), .12 + .07 * i)
    # 24-32: again, bigger: a man and his car
    groove(24, 32)
    for k, m, d, to in ((24, 29, 1.4, None), (25.5, 29, 1.9, 32), (27.5, 24, .5, None), (28, 25, 1.4, None), (29.5, 27, 1.4, None), (31, 24, .9, 29), (32, 17 + 12, 3.4, 17)): bs.add(e808(m, at(d), to), at(k), .85)
    for k, c, d in ((24, (53, 56, 60, 65, 68), .6), (25.5, (53, 56, 60), .22), (26.5, (56, 60, 63), .3), (27.5, (56, 60, 63, 68), .22), (28, (49, 53, 56, 61), .55), (29.5, (51, 55, 58), .22), (30, (51, 55, 58, 63), .55), (31, (48, 52, 55, 60), .7), (32, (53, 56, 60, 65, 72), 1.7)): ml.add(brass(c, at(d) + .12, 1.15), at(k), .55)
    for k, m, f, d in ((24.5, 77, None, .9), (25.5, 84, 80, 1.3), (27, 82, None, .45), (27.5, 80, None, .45), (28.5, 77, None, .9), (29.5, 85, 80, 1.2), (31, 84, None, .9)): ml.add(whistle(m, at(d), f), at(k), .26, -.15)
    for k, m, d, b in ((24.5, 65, 1, 0), (25.5, 72, 1.5, 1), (28.5, 65, 1, 0), (29.5, 73, 1.4, 1), (32, 53, 2.2, 1)): ml.add(pluck(m - 12, at(d) + .6, b), at(k), .6, .25)
    H = hall(); wet = np.vstack([fftconvolve(ml.x[c], H[c])[:N] for c in (0, 1)]); cl = np.vstack([fftconvolve(dr.x[c], H[c][:int(.5 * SR)])[:N] for c in (0, 1)])
    # the low end makes way for the kick
    duck = np.ones(N); kt = [4 + b * 8 + s for b in range(2) for s in (0, 1.5, 3.5, 4.5, 6) if 4 + b * 8 + s < 15.5] + [24 + s for s in (0, 1.5, 3.5, 4.5, 6)] + [21, 21.5, 22]
    for k in kt: i = int(at(k) * SR); n = int(.16 * SR); duck[i:i + n] = np.minimum(duck[i:i + n], .35 + .65 * np.linspace(0, 1, n) ** 1.5)
    x = dr.x * .8 + bs.x * duck * .78 + (ml.x * .62 + wet * .9) * (.6 + .4 * duck) + cl * .5 + fx.x * .5
    # indoors the street's music is behind a door
    a, b = int(at(15.6) * SR), int(at(16.1) * SR); return x
# ------------------------------------------------------------------ what is seen
def clip(n): return np.fromfile(f'{D}/{n}.f32', np.float32).astype(float)
def engine(rpm, load, cyl=8, seed=1, tone=1.0): # an engine as its cylinders fire: a pulse each, no two alike, through a pipe that rings
    n = len(rpm); r = np.random.default_rng(seed); ph = np.cumsum(rpm / 60 * cyl / 2) / SR; i = np.floor(ph).astype(int); f = ph - i; amp = .75 + .5 * r.random(i[-1] + 2); lop = np.array([1, .72, 1.12, .8, .95, 1.16, .7, 1.05]) if cyl == 8 else np.ones(8); p = np.exp(-f * (5.2 - 2.4 * load)) * np.sin(np.pi * np.minimum(1, f * 9)) * amp[i] * lop[i % 8]
    x = p - bp(p, None, 25); x = np.tanh(x * (1.6 + 2.6 * load)); g = noise(n) * p * .35 * (.3 + load); y = bp(x, None, 900 * tone) * 1.0 + bp(x, 900 * tone, 3400) * .42 * (.4 + load) + bp(g, 700, 6000) * .5; y += bp(x, 80, 160) * .9; return y * (.42 + .58 * load)
def curve(P, n0, n1): t = np.arange(int((n1 - n0) * B * SR)) / SR / B + n0; return np.interp(t, [p[0] for p in P], [p[1] for p in P])
def screech(d, f=900, seed=3): t = T(d); r = np.random.default_rng(seed); w = bp(r.standard_normal(len(t)), None, 14) * 30; o = sum(np.sin(2 * np.pi * np.cumsum(f * m * (1 + .012 * w)) / SR + m) * a for m, a in ((1, 1), (1.51, .5), (2.03, .45), (2.97, .2))); return (o * .3 + bp(noise(len(t)), 700, 4200) * .55) * np.clip(t * 26, 0, 1) * np.clip((d - t) * 9, 0, 1)
def siren(k0, k1, ph=0.0, fast=False): # an American wail: up in a second and a half, down slower; a yelp when near
    n = int((k1 - k0) * B * SR); t = np.arange(n) / SR; per = .33 if fast else 1.9; u = ((t / per + ph) % 1); s = np.where(u < .42, u / .42, 1 - (u - .42) / .58); f = 640 + 880 * s ** .8; p = 2 * np.pi * np.cumsum(f) / SR; return bp(np.tanh(np.sin(p) * 2.6) + .3 * np.sign(np.sin(p)), 500, 3600)
def doppler(x, d, v0=343.0): # x as heard at distance d(t), metres: later, duller and quieter
    n = len(x); t = np.arange(n) - d / v0 * SR; y = np.interp(t, np.arange(n), x, left=0); return y / (1 + d / 7)
def swish(d=.5, f0=500, f1=2600, peak=.5): x = sweep(d, f0, f1, .9); u = np.linspace(0, 1, len(x)); return x * np.where(u < peak, (u / peak) ** 2, ((1 - u) / (1 - peak)) ** 1.4) * 2.2
def paper(seed, d=.09): t = T(d); r = np.random.default_rng(seed); return bp(r.standard_normal(len(t)), 2600, 9500) * np.exp(-t * 46) * (r.random(len(t)) > .3) * .7
def step(seed, hard=1.0): # a boot's heel, then its sole, and a spur
    t = T(.24); r = np.random.default_rng(seed); heel = np.sin(2 * np.pi * 118 * t) * np.exp(-t * 62) * .9 + bp(r.standard_normal(len(t)), 300, 2400) * np.exp(-t * 95) * .8 * hard; so = np.roll(bp(r.standard_normal(len(t)), 500, 3800) * np.exp(-t * 60) * .3, int(.07 * SR)); so[:int(.07 * SR)] = 0; sp = sum(np.sin(2 * np.pi * f * t + r.random() * 6) * np.exp(-t * d) * a for f, d, a in ((4270, 26, .10), (5630, 30, .08), (7110, 36, .06))); return heel + so + np.roll(sp, int(.02 * SR)) * (t > .02)
def room(x, mix=.35): # block walls and foam: short, dark
    t = T(.5); ir = np.vstack([bp(noise(len(t)), 200, 3600) * np.exp(-t * 11) for _ in (0, 1)]) ; ir /= np.sqrt((ir ** 2).sum(1, keepdims=True)); x = np.atleast_2d(x); x = np.vstack([x[0], x[-1]]); w = np.vstack([fftconvolve(x[c], ir[c]) for c in (0, 1)]); o = np.zeros_like(w); o[:, :x.shape[1]] = x; return o + w * mix
def feet(who, a, b, else_): # when the boots really come down, as the film's own frames say (chase.json, range.json); a foot that touches twice is one step
    import json, os; L = sorted(k for f in STEPS if os.path.exists(f) for k, what, n, *_ in json.load(open(f))['heard'] if what == 'step' and n == who and a <= k < b); o = []
    for k in L:
        if not o or k - o[-1] > .34: o.append(k)
    return o or list(else_)
def noises():
    m = Mix(); n4 = int(at(16) * SR)
    # the muscle car: ticking over, blipped, dropped; three gears by the bend
    rpm = curve([(0, 760), (1.2, 780), (1.5, 2300), (1.9, 1200), (2.3, 900), (2.6, 3000), (2.95, 2500), (3.3, 4200), (4.2, 5400), (4.9, 6100), (5.05, 4200), (6.6, 6000), (6.75, 4500), (9.4, 6050), (9.6, 4700), (16, 5900)], 0, 16); ld = curve([(0, .16), (1.2, .2), (1.45, .8), (1.8, .1), (2.45, .85), (2.9, .5), (3, 1), (4.9, 1), (5, .3), (5.15, 1), (6.6, 1), (6.7, .25), (6.85, 1), (9.4, 1), (9.52, .2), (9.7, 1), (16, 1)], 0, 16)
    e = engine(rpm, ld, 8, 1); k = np.arange(len(e)) / SR / B; dist = np.interp(k, [0, 4, 4.2, 8, 8.1, 10, 10.02, 10.85, 12, 12.05, 13, 14, 16], [9, 9, 4.5, 6, 6.5, 6, 26, 2.2, 32, 5.5, 22, 48, 95]); fade = np.interp(k, [0, .6, 14, 15.8], [0, 1, 1, 0]); m.add(doppler(e, dist) * fade, 0, 2.5, -.05); wh = bp(e, 1200, 4000); m.add(doppler(wh, dist) * fade, 0, .8, .1)
    m.add(screech(at(1.7), 820), at(2.95), .42, -.1); m.add(screech(at(.7), 960, 4), at(5.0), .3, .2); m.add(screech(at(.6), 1010, 5), at(7.1), .26, -.2); m.add(screech(at(.9), 740, 6), at(9.1), .34, -.5); m.add(screech(at(.55), 1040, 8), at(10.6), .42, .3)
    # the deputies
    for a, b, d, ph, f, p in ((2, 8, [(2, 60), (4, 26), (8, 15)], .1, False, .3), (8, 10, [(8, 14), (10, 11)], .2, True, .2), (10, 12, [(10, 34), (11.15, 3), (12, 26)], .5, True, -.2), (12, 16, [(12, 13), (12.5, 2.6), (13.2, 20), (16, 110)], .0, False, .4)):
        s = siren(a, b, ph, f); kk = np.arange(len(s)) / SR / B + a; m.add(doppler(s, np.interp(kk, [q[0] for q in d], [q[1] for q in d])) * np.clip((kk - a) * 6, 0, 1) * np.clip((b - kk) * 8, 0, 1), at(a), .8, p)
    e2 = engine(curve([(4, 4200), (8, 5600), (8.2, 4300), (12, 5700), (16, 5200)], 4, 16), curve([(4, .9), (16, .9)], 4, 16), 8, 9); kk = np.arange(len(e2)) / SR / B + 4; m.add(doppler(e2, np.interp(kk, [4, 8, 10, 11.15, 12, 12.45, 14, 16], [24, 14, 30, 3, 20, 2.8, 50, 110])) * np.interp(kk, [4, 5, 15, 16], [0, 1, 1, 0]), at(4), 1.7, .35)
    # who they pass: a horn leaning away, and air
    for kp, f, p, d in ((5.45, 415, -.6, 1.1), (9.5, 330, -.6, 1.3), (7.55, 392, .55, .7)): t = T(at(d)); h = sum(np.sign(np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, at(d) * .45, at(d) * .6], [1.07, 1.06, .93]) * q) / SR)) for q in (f, f * 1.26)); m.add(bp(h, 300, 2600) * np.interp(t, [0, .04, at(d) * .5, at(d)], [0, .35, 1, 0]) * .3, at(kp) - at(d) * .5, .55, p); m.add(swish(.42, 300, 1700), at(kp) - .2, .7, p)
    m.add(swish(.5, 250, 2600, .5), at(10.86) - .25, 1.5, 0); m.add(swish(.45, 250, 2400), at(12.45) - .22, 1.1, .3); m.add(swish(.45, 250, 2200), at(12.8) - .22, .9, -.2)
    for i in range(70): k = 4.2 + 9.6 * R.random(); m.add(paper(i, .05 + .08 * R.random()), at(k), .16 + .2 * R.random(), R.uniform(-.8, .8))
    # the camera stays: wind, gulls none, a bill, boots
    t = T(at(5)); m.add(bp(noise(len(t)), 120, 700) * np.interp(t, [0, 1, at(4), at(5)], [0, .5, .4, 0]) * .5, at(12.5), .5); m.add(paper(90, .2), at(14.45), 1.1, .1); m.add(paper(91, .16), at(15.0), .7, .1)
    for i, k in enumerate(feet('cowboy', 13, 15.98, (13.95, 14.45, 14.92, 15.22, 15.79))): m.add(step(i, .8), at(k), min(1.5, .8 + .14 * i), .12)
    # the door, the room
    t = T(.7); door = (np.sin(2 * np.pi * 74 * t) * np.exp(-t * 16) + bp(noise(len(t)), 300, 2600) * np.exp(-t * 26) * .7); m.add(room(door), at(16) - .02, 1.0); t = T(at(1.4)); m.add(room(np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, .3, t[-1]], [310, 520, 280]) * (1 + .03 * np.sign(np.sin(2 * np.pi * 31 * t)))) / SR) * np.exp(-t * 3) * .12), at(16.1), .6)
    t = T(at(8.2)); m.add(bp(noise(len(t)), 90, 420) * .11 + np.sin(2 * np.pi * 120 * t) * .012, at(16), .8)
    for i, k in enumerate(feet('cowboy', 15.98, 19, (16.67, 17.48))): m.add(room(step(20 + i)), at(k), 1.35, 0)
    m.add(room(clip('draw1')), at(17.9), 1.0); 
    for i, k in enumerate((18.25, 18.62, 18.95, 19.25)): m.add(room(clip(f'spin{i % 3 + 1}')), at(k), .38); m.add(swish(.2, 700, 2600), at(k) - .1, .3)
    m.add(room(clip('snap1')), at(19.6), .9); m.add(room(clip('rack1')), at(20), 1.25)
    for i, k in enumerate((21, 21.5, 22)): m.add(room(clip(f'shot{i + 1}'), .5), at(k), 2.0 if i < 2 else 2.3); m.add(room(clip(f'brass{i + 1}')), at(k) + .34 + .07 * i, 1.1, .5 - .3 * i); m.add(paper(120 + i, .1), at(k) + .03, .7)
    m.add(bp(noise(int(.6 * SR)), 1800, 6500) * np.interp(T(.6), [0, .15, .6], [0, 1, 0]), at(22.75), .12) # he blows the smoke away
    m.add(paper(140, .12), at(23.4), .4)
    # the man in the suit and his car: a chirp, the door, the starter, twelve cylinders
    for d in (0, .11): t = T(.055); m.add(np.sin(2 * np.pi * 2350 * t) * np.clip((.055 - t) * 200, 0, 1) * np.clip(t * 400, 0, 1), at(24.5) + d, .24, .2)
    for i, k in enumerate(feet('suit', 24, 26, (24.38, 24.96))): t = T(.1); m.add(bp(noise(len(t)), 700, 4800) * np.exp(-t * 80) + np.sin(2 * np.pi * 210 * t) * np.exp(-t * 90) * .5, at(k), 1.15, -.1)
    t = T(.35); m.add(bp(noise(len(t)), 200, 1800) * np.exp(-t * 34) + np.sin(2 * np.pi * 62 * t) * np.exp(-t * 20) * 1.1, at(26.74), 1.1); m.add(bp(noise(len(t)), 500, 5000) * np.exp(-t * 70), at(25.22), 1.5)
    t = T(.3); m.add(np.sin(2 * np.pi * np.cumsum(190 + 40 * np.sin(2 * np.pi * 11 * t)) / SR) * .25 * np.clip((.3 - t) * 20, 0, 1), at(26.8), .7)
    rp = curve([(26.9, 900), (27.1, 4600), (27.5, 1700), (27.9, 2600), (28, 5200), (28.9, 8600), (29, 6500), (30, 8700), (30.1, 6900), (31.2, 8600), (31.3, 7100), (34, 8300)], 26.9, 34); lo = curve([(26.9, 1), (27.15, 1), (27.3, .1), (27.9, .4), (28, 1), (28.93, 1), (28.97, .15), (29.05, 1), (30, 1), (30.05, .15), (30.13, 1), (34, 1)], 26.9, 34); e3 = engine(rp, lo, 12, 5, 1.8); kk = np.arange(len(e3)) / SR / B + 26.9; m.add(doppler(e3, np.interp(kk, [26.9, 28, 28.9, 29.6, 31, 34], [5, 6, 2.6, 9, 34, 150])) * np.interp(kk, [26.9, 27, 32.4, 33.6], [0, 1, 1, 0]), at(26.9), 2.9, 0); m.add(screech(at(1.0), 1100, 12), at(28), .4, .1); m.add(swish(.5, 260, 2800), at(28.95) - .25, 1.3, .2)
    t = T(at(4)); m.add(bp(noise(len(t)), 150, 900) * np.interp(t, [0, 1, at(4)], [0, .45, .15]) * .35, at(30.6), 1.1)
    m.add(swish(at(2.6), 200, 3200, .96), at(31.4), .9); return m.x
EASE, DRIVE = .3, .8 # how far loud stretches are held down, how hard the peaks are pressed: enough for small speakers, little enough that three shots still jump out
def master(x): # (the level: the highest peak, between the samples too, at -2 dB, so no player's converter or the packed files clip)
    x = np.vstack([bp(c, 28) for c in x]); r = np.sqrt(np.convolve((x ** 2).mean(0), np.ones(4800) / 4800, 'same') + 1e-9); g = np.minimum(1, (.24 / r)) ** EASE; x = x * g; x = np.tanh(x * DRIVE); from scipy.signal import resample_poly; x *= .8 / max(abs(resample_poly(c, 4, 1)).max() for c in x); f = int(.5 * SR); x[:, -f:] *= np.linspace(1, 0, f) ** 1.5; x[:, :200] *= np.linspace(0, 1, 200); return x
def report(a, b): # what each beat is made of, so the balance can be read where it can't be heard
    for k in range(0, 34, 2): i, j = int(at(k) * SR), int(at(k + 2) * SR); q = lambda x: 20 * np.log10(np.sqrt((x[:, i:j] ** 2).mean()) + 1e-6); print(f'{k:3d}-{k + 2:<3d} track {q(a):6.1f} dB  noises {q(b):6.1f} dB  noises peak {abs(b[:, i:j]).max():.2f}')
if __name__ == '__main__':
    a = track() if '--noise' not in sys.argv else np.zeros((2, N)); b = noises() if '--music' not in sys.argv else np.zeros((2, N)); pk = lambda x: float(np.sqrt((x ** 2).mean()));
    print('track', round(pk(a), 3), 'noises', round(pk(b), 3)); s = np.clip((track_level := .55) * a + .95 * b, -9, 9); y = master(s); import wave
    w = wave.open(sys.argv[2], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y.T, -1, 1) * 32767).astype('<i2').tobytes()); w.close(); print('length', y.shape[1] / SR, 'peak', round(float(abs(y).max()), 3))
    report(.55 * a, .95 * b)
