#!/usr/bin/env python3
"""The film's sound: our own song Bad Investment cut to it (song.py), and under it the noises of what is seen, made here from nothing but arithmetic (the guns are the game's own, src/audio/guns.js).
  node tools/story/film/clips.mjs DIR; python3 tools/story/film/sound.py DIR OUT.wav [--steps chase.json,range.json] [--music] [--noise]
Beats are the film's (cut.js). The file starts song.PRE seconds before beat 0, as the film does: the picture stands still that long."""
import sys, os, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve
SR = 48000; BPM = 138; B = 60 / BPM; import song; BEATS = 80; PRE = song.PRE; LEN = PRE + song.BEATS[-1] * B + 1; N = int(LEN * SR); D = sys.argv[1]; STEPS = sys.argv[sys.argv.index('--steps') + 1].split(',') if '--steps' in sys.argv else []; R = np.random.default_rng(7)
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
        i = int(round((t + PRE) * SR)); sig = np.atleast_2d(sig)
        if sig.shape[0] == 1: a = (pan + 1) * np.pi / 4; sig = np.vstack([sig[0] * np.cos(a), sig[0] * np.sin(a)]) * 1.2
        if i < 0: sig = sig[:, -i:]; i = 0
        n = min(sig.shape[1], N - i)
        if n > 0: s.x[:, i:i + n] += sig[:, :n] * g
def sweep(d, a, b, q=.5):
    t = T(d); n = len(t); x = noise(n); o = np.zeros(n); W = 2048; w = np.hanning(W)
    for i in range(0, n - W, W // 2): f = a * (b / a) ** (i / n); o[i:i + W] += sosfilt(butter(2, [f * (1 - q * .5), min(f * (1 + q * .5), 22000)], 'band', fs=SR, output='sos'), x[i:i + W]) * w
    return o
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
def wash(n, seed=5): # the sea below: a wave comes in, breaks, runs back
    r = np.random.default_rng(seed); t = np.arange(n) / SR; o = np.zeros((2, n)); x = r.standard_normal((2, n + SR))
    for q in range(int(n / SR / 2.6) + 2): c = q * 2.6 + r.random() * .9; e = np.where(t < c, np.exp(-((t - c) / .7) ** 2), np.exp(-(t - c) / 1.5)); p = .5 + .35 * np.sin(q * 2.1); o[0] += e * (1 - p); o[1] += e * p
    return np.vstack([bp(x[c][:n], 220, 1500) * o[c] + bp(x[c][:n], 60, 260) * .5 * o[c] for c in (0, 1)])
def noises():
    m = Mix(); K = lambda x, a: np.arange(x.shape[-1]) / SR / B + a
    # the picture: the sea below it, a helicopter a mile off, wind in the palms; then the car's starter, its idle
    w = wash(int((at(19) + PRE) * SR)); k = K(w, -PRE / B); m.add(w * np.interp(k, [-1, 1, 14, 17], [0, 1, 1, 0]), -PRE, .5); h = bp(noise(int(at(13) * SR)), 70, 420); k = K(h, 0); m.add(h * (.35 + .65 * np.maximum(0, np.sin(2 * np.pi * 11.3 * k * B)) ** 3) * np.interp(k, [0, 2, 8, 13], [0, 1, .5, 0]), 0, .16, .3)
    t = T(at(.95)); m.add((bp(np.sign(np.sin(2 * np.pi * np.cumsum(92 + 26 * np.sin(2 * np.pi * 7.2 * t)) / SR)), 90, 1500) * .5 + bp(noise(len(t)), 600, 3000) * .16 * (1 + np.sin(2 * np.pi * 7.2 * t))) * np.clip(t * 30, 0, 1) * np.clip((t[-1] - t) * 18, 0, 1), at(8.05), .34, -.25)
    rpm = curve([(8.9, 700), (9.05, 1900), (9.5, 1050), (10.2, 800), (12.8, 780), (13.05, 2900), (13.5, 2300), (14.6, 3700), (15.9, 4500), (16.3, 5600), (17.7, 6050), (17.9, 4300), (20.7, 6000), (20.95, 4600), (24.9, 6000), (25.15, 4900), (30, 5950), (36.4, 5700)], 8.9, 36.4); ld = curve([(8.9, .5), (9.3, .3), (10, .15), (12.8, .16), (13, .9), (13.4, .4), (14.4, .8), (15.9, .9), (16, 1), (17.7, 1), (17.8, .2), (17.95, 1), (20.7, 1), (20.82, .2), (21, 1), (24.9, 1), (25.02, .2), (25.2, 1), (36.4, 1)], 8.9, 36.4)
    e = engine(rpm, ld, 8, 1); k = K(e, 8.9); dist = np.interp(k, [8.9, 16, 16.6, 19, 22, 22.02, 27, 27.02, 29.2, 31, 33, 36.4], [8, 6.6, 6.6, 6, 5.9, 5, 4.4, 56, 2.3, 50, 95, 170]); fade = np.interp(k, [8.9, 9, 34, 36.3], [0, 1, 1, 0]); m.add(doppler(e, dist) * fade, at(8.9), 2.1, -.05); m.add(doppler(bp(e, 1200, 4000), dist) * fade, at(8.9), .8, .1)
    # its wheels: spinning on the spot, then away; and into every bend round somebody
    x = screech(at(3.3), 760, 3); k = K(x, 13.6); m.add(x * np.interp(k, [13.6, 14.4, 15.9, 16.9], [.25, .6, 1, .2]), at(13.6), .5, -.2); w = bp(noise(int(at(3.6) * SR)), 180, 1500); k = K(w, 14.6); m.add(w * np.interp(k, [14.6, 16.1, 16.5, 18.2], [0, .5, 1, 0]), at(14.6), .5, .05)
    # the picture turns into the street: air that runs away down the road with the light, beats 4 to 8
    x = swish(at(4.2), 260, 4200, .75); k = K(x, 4); m.add(x * np.interp(k, [4, 5, 7.4, 8.2], [0, .6, 1, 0]), at(4), .3, .15); m.add(wash(int(at(4.4) * SR), 5) * np.interp(np.arange(int(at(4.4) * SR)) / SR / B, [0, 2.4, 4.4], [0, 1, 0]), at(4), .2, .3)
    for k, d, f, g, p in ((19.1, .9, 960, .26, .2), (21.8, .8, 1010, .22, -.2), (24.4, .9, 900, .24, .25), (27.6, .8, 1040, .16, .3)): m.add(screech(at(d), f, int(k)), at(k), g, p)
    # the deputies
    for a, b, d, ph, f, p in ((17.6, 22, [(17.6, 95), (20, 44), (22, 24)], .1, False, .3), (22, 27, [(22, 20), (25, 15), (27, 15)], .2, True, .2), (27, 31, [(27, 72), (30.2, 3), (31, 24)], .5, True, -.2), (31, 36.4, [(31, 12), (31.4, 22), (36.4, 230)], .0, False, .4)):
        s = siren(a, b, ph, f); k = K(s, a); m.add(doppler(s, np.interp(k, [q[0] for q in d], [q[1] for q in d])) * np.clip((k - a) * 5, 0, 1) * np.clip((b - k) * 6, 0, 1), at(a), .62, p)
    e2 = engine(curve([(18, 4300), (22, 5700), (22.3, 4400), (27, 5700), (36, 5300)], 18, 36), curve([(18, .9), (36, .9)], 18, 36), 8, 9); k = K(e2, 18); m.add(doppler(e2, np.interp(k, [18, 22, 22.3, 27, 27.02, 30.2, 30.6, 30.95, 33, 36], [70, 26, 16, 16, 75, 3, 9, 3.2, 60, 160])) * np.interp(k, [18, 20, 34, 36], [0, 1, 1, 0]), at(18), 1.4, .35)
    # who they pass: a horn leaning away, and air
    for kp, f, p, d in ((19.63, 415, -.6, 1.3), (25.14, 330, -.6, 1.5), (22.42, 392, .55, .9)): t = T(at(d)); h = sum(np.sign(np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, at(d) * .45, at(d) * .6], [1.07, 1.06, .93]) * q) / SR)) for q in (f, f * 1.26)); m.add(bp(h, 300, 2600) * np.interp(t, [0, .04, at(d) * .5, at(d)], [0, .35, 1, 0]) * .3, at(kp) - at(d) * .5, .4, p); m.add(swish(.42, 300, 1700), at(kp) - .2, .7, p)
    m.add(swish(.55, 250, 2600, .5), at(29.2) - .27, 1.5, 0); m.add(swish(.48, 250, 2400), at(30.2) - .24, 1.1, .3); m.add(swish(.48, 250, 2200), at(30.95) - .24, .9, -.2)
    for i in range(80): k = 18.8 + 12.6 * R.random(); m.add(paper(i, .05 + .08 * R.random()), at(k), .14 + .18 * R.random(), R.uniform(-.8, .8))
    # the camera stays: the sea again, a bill, boots
    w = wash(int(at(9.4) * SR), 8); k = K(w, 31); m.add(w * np.interp(k, [31, 32.5, 39, 40.3], [0, 1, .7, 0]), at(31), .42); m.add(paper(90, .2), at(32.2), 1.1, .1); m.add(paper(91, .16), at(33.1), .7, .1)
    for i, k in enumerate(feet('cowboy', 31.5, 39.98, (32.9, 34.0, 35.1, 36.2, 37.3, 38.4, 39.5))): m.add(step(i, .8), at(k), min(1.4, .75 + .08 * i), .12 if i % 2 else -.02)
    # the door, the room
    t = T(.7); door = (np.sin(2 * np.pi * 74 * t) * np.exp(-t * 16) + bp(noise(len(t)), 300, 2600) * np.exp(-t * 26) * .7); m.add(room(door), at(40) - .02, 1.0); t = T(at(1.4)); m.add(room(np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, .3, t[-1]], [310, 520, 280]) * (1 + .03 * np.sign(np.sin(2 * np.pi * 31 * t)))) / SR) * np.exp(-t * 3) * .12), at(40.1), .6)
    t = T(at(16)); m.add((bp(noise(len(t)), 90, 420) * .11 + np.sin(2 * np.pi * 120 * t) * .012) * np.clip(t * 4, 0, 1) * np.clip((t[-1] - t) * 6, 0, 1), at(40), .8)
    for i, k in enumerate(feet('cowboy', 40, 43, (40.3, 41.4, 42.5))): m.add(room(step(20 + i)), at(k), 1.3, 0)
    m.add(room(clip('draw1')), at(43.4), 1.0)
    for i in range(8): u = i / 8; k = 43.85 + 2 * (np.sqrt(u / 2) if u < .5 else 1 - np.sqrt((1 - u) / 2)); m.add(room(clip(f'spin{i % 3 + 1}')), at(k), .34); m.add(swish(.2, 700, 2600), at(k) - .1, .26)
    m.add(swish(.4, 500, 2000), at(46.4) - .2, .3); m.add(room(clip('snap1')), at(46.82), .95); m.add(room(clip('rack1')), at(47.2), 1.25)
    for i, k in enumerate((48, 49, 50)): m.add(room(clip(f'shot{i + 1}'), .5), at(k), 2.0 if i < 2 else 2.3); m.add(room(clip(f'brass{i + 1}')), at(k) + .34 + .05 * i, 1.1, .5 - .3 * i); m.add(paper(120 + i, .1), at(k) + .03, .7)
    m.add(bp(noise(int(.6 * SR)), 1800, 6500) * np.interp(T(.6), [0, .15, .6], [0, 1, 0]), at(52.1), .14); m.add(paper(140, .12), at(53.1), .4); m.add(paper(141, .1), at(54.2), .3) # he blows the smoke away; his hat
    # the man in the suit and his car: a chirp, the door, the starter, twelve cylinders
    m.add(swish(.45, 300, 2400), at(56) - .25, .9)
    for d in (0, .165): t = T(.055); m.add(np.sin(2 * np.pi * 2350 * t) * np.clip((.055 - t) * 200, 0, 1) * np.clip(t * 400, 0, 1), at(57.2) + d, .22, .2)
    for i, k in enumerate(feet('suit', 56, 58.8, (56.4, 57.5))): t = T(.1); m.add(bp(noise(len(t)), 700, 4800) * np.exp(-t * 80) + np.sin(2 * np.pi * 210 * t) * np.exp(-t * 90) * .5, at(k), 1.1, -.1)
    t = T(.35); m.add(bp(noise(len(t)), 500, 5000) * np.exp(-t * 70), at(58.32), 1.5); m.add(bp(noise(len(t)), 200, 1800) * np.exp(-t * 34) + np.sin(2 * np.pi * 62 * t) * np.exp(-t * 20) * 1.1, at(61.36), 1.15)
    t = T(.34); m.add(np.sin(2 * np.pi * np.cumsum(190 + 40 * np.sin(2 * np.pi * 11 * t)) / SR) * .25 * np.clip((.34 - t) * 20, 0, 1) * np.clip(t * 60, 0, 1), at(61.72), .75)
    rp = curve([(62.45, 900), (62.75, 4700), (63.1, 2300), (63.3, 3900), (63.65, 2200), (63.95, 4200), (64.1, 5600), (65.7, 8600), (65.85, 6500), (68.2, 8700), (68.35, 6900), (71.4, 8600), (71.55, 7100), (80, 8500)], 62.45, 80); lo = curve([(62.45, 1), (62.8, 1), (63, .1), (63.2, .7), (63.5, .15), (63.8, .7), (64, 1), (65.7, 1), (65.76, .15), (65.9, 1), (68.2, 1), (68.26, .15), (68.4, 1), (71.4, 1), (71.46, .15), (71.6, 1), (80, 1)], 62.45, 80); e3 = engine(rp, lo, 12, 5, 1.8); k = K(e3, 62.45)
    m.add(doppler(e3, np.interp(k, [62.45, 64, 65.1, 66, 66.01, 70, 71.2, 73, 76, 80], [4.5, 5, 2.4, 9, 5, 4.6, 5.4, 26, 110, 300])) * np.interp(k, [62.45, 62.55, 76, 79.5], [0, 1, 1, 0]), at(62.45), 2.3, 0); m.add(screech(at(1.9), 1100, 12), at(64), .34, .1); m.add(swish(.5, 260, 2800), at(65.1) - .25, 1.0, .2)
    # the sign: it's quiet there but for the sea and the grass
    w = wash(int(at(13) * SR), 11); k = K(w, 73); m.add(w * np.interp(k, [73, 76, 84, 86], [0, 1, .8, 0]), at(73), .5); t = T(at(12)); m.add(np.sin(2 * np.pi * 4380 * t) * np.maximum(0, np.sin(2 * np.pi * 21 * t)) ** 2 * (np.sin(2 * np.pi * 1.7 * t) > -.2) * np.interp(t, [0, 2, t[-1] - 1, t[-1]], [0, 1, 1, 0]), at(74), .012, .4)
    m.add(swish(at(3.6), 160, 1800, .6), at(71.6), .6); return m.x
def master(track, seen): # the song, its quiet stretches lifted a little; what is seen lies under it, and it steps back a little for the three shots. (The highest peak, between the samples too, stays a little over a decibel under full, so no player's converter or packed file clips)
    from scipy.signal import resample_poly; r = np.sqrt(np.convolve((seen ** 2).mean(0), np.ones(4800) / 4800, 'same') + 1e-9); seen = seen * np.minimum(1, .16 / r) ** .35; duck = np.ones(N)
    for k in (48, 49, 50): i = int((at(k) + PRE) * SR); n = int(.3 * SR); duck[i - 200:i] = np.linspace(1, .55, 200); duck[i:i + n] = .55 + .45 * np.linspace(0, 1, n) ** 1.4
    rt = np.sqrt(np.convolve((track ** 2).mean(0), np.hanning(48000) / np.hanning(48000).sum(), 'same') + 1e-9); track = track * np.clip((.2 / rt) ** .32, 1, 1.5); k = np.arange(N) / SR / B - PRE / B; seen = seen * np.interp(k, [16, 18, 27, 30, 32], [1, .78, .78, .9, 1])
    x = track * duck + seen; x = np.vstack([bp(c, 25) for c in x]); a = .78; x = np.where(abs(x) > a, np.sign(x) * (a + (1.02 - a) * np.tanh((abs(x) - a) / (1.02 - a))), x); x *= .87 / max(abs(resample_poly(c, 4, 1)).max() for c in x); return x
def report(a, b): # what each stretch is made of, so the balance can be read where it can't be heard
    for k in range(0, 84, 4): i, j = int((at(k) + PRE) * SR), int((at(k + 4) + PRE) * SR); q = lambda x: 20 * np.log10(np.sqrt((x[:, i:j] ** 2).mean()) + 1e-6); print(f'{k:3d}-{k + 4:<3d} song {q(a):6.1f} dB  noises {q(b):6.1f} dB  noises peak {abs(b[:, i:j]).max():.2f}')
if __name__ == '__main__':
    a = np.zeros((2, N)); y = song.cut(); n = min(N, y.shape[1]); a[:, :n] = y[:, :n]
    if '--noise' in sys.argv: a *= 0
    b = noises() * .36 if '--music' not in sys.argv else np.zeros((2, N)); y = master(a, b); import wave
    w = wave.open(sys.argv[2], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y.T, -1, 1) * 32767).astype('<i2').tobytes()); w.close(); print('length', round(y.shape[1] / SR, 3), 'peak', round(float(abs(y).max()), 3)); report(a, b)
