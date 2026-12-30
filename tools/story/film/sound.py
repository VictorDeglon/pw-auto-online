#!/usr/bin/env python3
"""The film's sound: our own song Bad Investment cut to it (song.py), and under it the noises of what is seen, made here from nothing but arithmetic (the guns are the game's own, src/audio/guns.js).
  node tools/story/film/clips.mjs DIR; python3 tools/story/film/sound.py DIR OUT.wav [--steps chase.json,range.json] [--music] [--noise]
Beats are the film's (cut.js). The file starts song.PRE seconds before beat 0, as the film does: the picture stands still that long."""
import sys, os, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve
SR = 48000; BPM = 138; B = 60 / BPM; import song; SHOTS = (88, 90, 92); BEATS = 128; PRE = song.PRE; LEN = PRE + song.BEATS[-1] * B + 1; N = int(LEN * SR); D = sys.argv[1]; STEPS = sys.argv[sys.argv.index('--steps') + 1].split(',') if '--steps' in sys.argv else []; R = np.random.default_rng(7)
at = lambda k: k * B
def bp(x, lo=None, hi=None, o=2):
    if lo and hi: s = butter(o, [lo, hi], 'band', fs=SR, output='sos')
    elif lo: s = butter(o, lo, 'high', fs=SR, output='sos')
    else: s = butter(o, hi, 'low', fs=SR, output='sos')
    return sosfilt(s, x)
def noise(n): return R.standard_normal(n)
def T(d): return np.arange(int(d * SR)) / SR
class Mix:
    def __init__(s): s.x = np.zeros((2, N)); s.off = 0.0 # (off: for what is written down in an older count of beats)
    def add(s, sig, t, g=1.0, pan=0.0):
        i = int(round((t + s.off + PRE) * SR)); sig = np.atleast_2d(sig)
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
    rpm = curve([(8.9, 700), (9.05, 1900), (9.5, 1050), (10.2, 800), (12.8, 780), (13.05, 2900), (13.5, 2300), (14.6, 3700), (15.9, 4500), (16.3, 5600), (17.7, 6050), (17.9, 4300), (20.7, 6000), (20.95, 4600), (24.4, 5900), (24.65, 4800), (28.9, 6000), (29.15, 4900), (34, 5950), (40.4, 5700)], 8.9, 40.4); ld = curve([(8.9, .5), (9.3, .3), (10, .15), (12.8, .16), (13, .9), (13.4, .4), (14.4, .8), (15.9, .9), (16, 1), (17.7, 1), (17.8, .2), (17.95, 1), (20.7, 1), (20.82, .2), (21, 1), (24.4, 1), (24.52, .2), (24.7, 1), (28.9, 1), (29.02, .2), (29.2, 1), (40.4, 1)], 8.9, 40.4)
    e = engine(rpm, ld, 8, 1); k = K(e, 8.9); dist = np.interp(k, [8.9, 16, 16.6, 19, 22, 22.02, 31, 31.02, 33.2, 35, 37, 40.4], [8, 6.6, 6.6, 6, 5.9, 5, 3.8, 56, 2.3, 50, 95, 170]); fade = np.interp(k, [8.9, 9, 38, 40.3], [0, 1, 1, 0]); m.add(doppler(e, dist) * fade, at(8.9), 2.1, -.05); m.add(doppler(bp(e, 1200, 4000), dist) * fade, at(8.9), .8, .1)
    # its wheels: spinning on the spot, then away; and into every bend round somebody
    x = screech(at(3.3), 760, 3); k = K(x, 13.6); m.add(x * np.interp(k, [13.6, 14.4, 15.9, 16.9], [.25, .6, 1, .2]), at(13.6), .5, -.2); w = bp(noise(int(at(3.6) * SR)), 180, 1500); k = K(w, 14.6); m.add(w * np.interp(k, [14.6, 16.1, 16.5, 18.2], [0, .5, 1, 0]), at(14.6), .5, .05)
    # the picture turns into the street: air that runs away down the road with the light, beats 4 to 8
    x = swish(at(4.2), 260, 4200, .75); k = K(x, 4); m.add(x * np.interp(k, [4, 5, 7.4, 8.2], [0, .6, 1, 0]), at(4), .3, .15); m.add(wash(int(at(4.4) * SR), 5) * np.interp(np.arange(int(at(4.4) * SR)) / SR / B, [0, 2.4, 4.4], [0, 1, 0]), at(4), .2, .3)
    for k, d, f, g, p in ((19.1, .9, 960, .26, .2), (21.8, .8, 1010, .22, -.2), (23.4, .9, 930, .2, -.2), (26, .8, 1000, .22, .2), (28.6, .9, 900, .24, .25), (31.6, .8, 1040, .16, .3)): m.add(screech(at(d), f, int(k)), at(k), g, p)
    # the deputies
    for a, b, d, ph, f, p in ((17.6, 22, [(17.6, 95), (20, 44), (22, 24)], .1, False, .3), (22, 31, [(22, 42), (26, 22), (29, 15), (31, 15)], .2, True, .2), (31, 35, [(31, 72), (34.2, 3), (35, 24)], .5, True, -.2), (35, 40.4, [(35, 12), (35.4, 22), (40.4, 230)], .0, False, .4)):
        s = siren(a, b, ph, f); k = K(s, a); m.add(doppler(s, np.interp(k, [q[0] for q in d], [q[1] for q in d])) * np.clip((k - a) * 5, 0, 1) * np.clip((b - k) * 6, 0, 1), at(a), .62, p)
    e2 = engine(curve([(18, 4300), (22, 5700), (22.3, 4400), (31, 5700), (40, 5300)], 18, 40), curve([(18, .9), (40, .9)], 18, 40), 8, 9); k = K(e2, 18); m.add(doppler(e2, np.interp(k, [18, 22, 22.3, 29, 31, 31.02, 34.2, 34.6, 34.95, 37, 40], [70, 26, 44, 16, 16, 75, 3, 9, 3.2, 60, 160])) * np.interp(k, [18, 20, 38, 40], [0, 1, 1, 0]), at(18), 1.4, .35)
    # who they pass: a horn leaning away, and air
    for kp, f, p, d in ((19.63, 415, -.6, 1.3), (23.63, 415, .6, 1.1), (29.14, 330, .6, 1.5), (26.42, 392, -.55, .9)): t = T(at(d)); h = sum(np.sign(np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, at(d) * .45, at(d) * .6], [1.07, 1.06, .93]) * q) / SR)) for q in (f, f * 1.26)); m.add(bp(h, 300, 2600) * np.interp(t, [0, .04, at(d) * .5, at(d)], [0, .35, 1, 0]) * .3, at(kp) - at(d) * .5, .4, p); m.add(swish(.42, 300, 1700), at(kp) - .2, .7, p)
    m.add(swish(.55, 250, 2600, .5), at(33.2) - .27, 1.5, 0); m.add(swish(.48, 250, 2400), at(34.2) - .24, 1.1, .3); m.add(swish(.48, 250, 2200), at(34.95) - .24, .9, -.2)
    for i in range(100): k = 18.8 + 16.6 * R.random(); m.add(paper(i, .05 + .08 * R.random()), at(k), .14 + .18 * R.random(), R.uniform(-.8, .8))
    # the helicopter: two broad blades that slap the air eleven times a second, a turbine behind them, nearer than anyone would like; and the gun in its door, walked up and down the road
    d = ([8, 12, 16, 20, 22, 22.02, 24.4, 26.4, 28.6, 31, 31.02, 34, 36, 38, 41], [420, 300, 170, 60, 42, 40, 26, 9, 6, 7, 30, 12, 10, 26, 95]); n = int(at(33) * SR); x = noise(n); k = K(x, 8); f = np.cumsum(np.full(n, 10.9)) / SR; hit = np.exp(-(((f % 1) - .22) / .085) ** 2); th = np.sin(2 * np.pi * np.cumsum(58 - 22 * (f % 1)) / SR) * hit * 1.3 + bp(x, 60, 900) * hit ** 1.4 * .9 + bp(x, 2300, 5200) * .035 + np.sin(2 * np.pi * 3150 * np.arange(n) / SR) * .008
    m.add(doppler(th, np.interp(k, *d)) * np.interp(k, [8, 10, 39, 41], [0, 1, 1, 0]), at(8), 2.2, .1); i = 0
    for a, b in ((19.8, 21.95), (23.5, 24.3), (24.8, 26.1), (26.35, 28.5), (28.75, 30.95), (31.05, 32.7), (33.0, 34.6), (35.0, 35.9)): # (chase.js, W: when he fires)
        for t0 in np.arange(at(a), at(b), .08): t = T(.3); r = np.random.default_rng(700 + i); g = r.standard_normal(len(t)); near = np.interp(t0 / B, *d); gn = min(1.15, 9 / near) * .62; m.add((bp(g, 90, 700) * np.exp(-t * 34) * 1.6 + bp(g, 900, 7000) * np.exp(-t * 75) * 1.1 + np.sin(2 * np.pi * 74 * t) * np.exp(-t * 30) * .7), t0 + near / 343, gn, .15); tl = t0 + near / 420; m.add(bp(g[::-1], 500, 5000) * np.exp(-t * 60) * (.5 + r.random()), tl, .34, r.uniform(-.6, .6)); i += 1; \
            (r.random() < .22) and m.add(np.sin(2 * np.pi * np.cumsum(np.linspace(2600 + 1500 * r.random(), 900, len(t))) / SR) * np.exp(-t * 11) * np.clip(t * 90, 0, 1), tl + .02, .11, r.uniform(-.8, .8)); (r.random() < .5) and m.add(np.sin(2 * np.pi * (4300 + 1400 * r.random()) * t) * np.exp(-t * 26), t0 + .55 + .3 * r.random(), .05, r.uniform(-.7, .7))
    # the camera stays: the sea again, a bill, boots
    m.off = at(4); w = wash(int(at(26) * SR), 8); k = K(w, 31); m.add(w * np.interp(k, [31, 32.5, 39, 49, 54, 56.6], [0, 1, .75, .8, .6, 0]), at(31), .42); m.add(paper(90, .2), at(32.2), 1.1, .1); m.add(paper(91, .16), at(33.1), .7, .1)
    for i, k in enumerate(q - 4 for q in feet('cowboy', 35.5, 45.4, (36.9, 38.0, 39.1, 40.2, 41.3, 42.4, 43.5))): m.add(step(i, .8), at(k), min(1.4, .75 + .08 * i), .12 if i % 2 else -.02)
    # his lift: an old eight that wants a new exhaust. It comes from behind, squeaks to a stop, waits while he sits down, and goes on the beat; from there on the lens rides with it
    m.off = 0; e4 = engine(curve([(36, 1900), (40, 1700), (42, 1050), (43, 720), (47.95, 690), (48.15, 1500), (49.6, 2300), (50.9, 2650), (51.15, 1750), (53, 2350), (55, 2500), (60, 2350), (61.6, 1400), (63.3, 740), (65.4, 700), (65.65, 1500), (67, 2400), (68.3, 2700), (68.6, 1900), (72, 2700)], 36, 72), curve([(36, .4), (41, .2), (43, .16), (47.95, .16), (48.1, .9), (50.9, .8), (51, .15), (51.2, .7), (56, .5), (60, .3), (63.3, .16), (65.4, .16), (65.6, .9), (72, .8)], 36, 72), 8, 14, .8); k = K(e4, 36)
    m.add(doppler(e4, np.interp(k, [36, 39.7, 43, 48, 50, 52.6, 54, 56, 57, 59, 60, 63.3, 65.4, 68, 72], [40, 2.6, 7, 6.2, 5, 8, 10, 14, 10, 5, 4.6, 5.2, 6, 9, 34])) * np.interp(k, [36, 38, 69, 71.6], [0, 1, 1, 0]), at(36), 1.5, -.15)
    creak = lambda d, a, b, q: (lambda t: np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, d * .6, d], [a, b, a * .9]) * (1 + .02 * np.sign(np.sin(2 * np.pi * q * t)))) / SR) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2)(T(d))
    for k, f, g in ((42.25, 2150, .05), (62.75, 2050, .05)): m.add(screech(at(.75), f, int(k)), at(k), g, -.1)
    for k, a, b, g in ((43.05, 330, 210, .10), (46.35, 420, 260, .16), (48.05, 240, 330, .10), (63.35, 320, 220, .10), (63.95, 280, 430, .16), (65.6, 250, 340, .08)): m.add(creak(.34, a, b, 37), at(k), g, -.05) # its springs
    for k, g, p in ((39.17, .8, -.3), (40.02, 1.0, -.2), (51.15, .7, .1), (52.3, .85, .1)): t = T(.4); r = np.random.default_rng(int(k * 100)); m.add(np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, .12, .4], [84, 52, 46])) / SR) * np.exp(-t * 17) * 1.2 + bp(r.standard_normal(len(t)), 90, 520) * np.exp(-t * 36) * 1.3 + bp(r.standard_normal(len(t)), 900, 4200) * np.exp(-t * 26) * (.35 + .65 * np.sin(2 * np.pi * 23 * t) ** 2) * .16, at(k), g, p); m.add(creak(.3, 300, 210, int(k)), at(k + .12), .08 * g, p) # its wheels over the kerb, up and down again: a thud, and what lies in the bed rattles
    for k in (47, 47.5): t = T(.5); r = np.random.default_rng(int(k * 10)); m.add(np.sin(2 * np.pi * 96 * t) * np.exp(-t * 26) * 1.1 + sum(np.sin(2 * np.pi * f * t + f) * np.exp(-t * d) * a for f, d, a in ((233, 17, .4), (391, 21, .3), (742, 30, .2), (1310, 42, .12))) + bp(r.standard_normal(len(t)), 700, 5200) * np.exp(-t * 85) * .9, at(k), 1.0, .05) # two slaps on the steel
    w = bp(noise(int(at(12.4) * SR)), 110, 720); k = K(w, 48.6); m.add(w * np.interp(k, [48.6, 50.5, 56, 57.4, 59.6, 61], [0, .4, .5, 1, 1, 0]) * (1 + .25 * np.sin(2 * np.pi * 1.3 * k * B)), at(48.6), .5) # the wind of it
    clap = lambda seed, lo=850: (lambda t, r: bp(r.standard_normal(len(t)), lo, 5600) * np.exp(-t * 75) + bp(r.standard_normal(len(t)), 300, 1500) * np.exp(-t * 48) * .6)(T(.16), np.random.default_rng(seed))
    m.add(clap(500, 700), at(50), 2.1, .12)
    for i in range(16): k = 48.1 + i * .335; t = T(.12); r = np.random.default_rng(600 + i); m.add((np.sin(2 * np.pi * 92 * t) * np.exp(-t * 55) * .6 + bp(r.standard_normal(len(t)), 400, 3000) * np.exp(-t * 70) * .5), at(k), .75 * np.interp(k, [48, 48.6, 50, 53.3], [.9, 1, .8, .7]), .35 - .5 * (k > 52.5)) # who runs past
    for k in (53, 54, 55, 56, 57): [m.add(clap(700 + int(k) * 9 + j), at(k) + .012 * j + .004 * (j % 3), .42 * np.interp(k, [53, 54.6, 56, 57], [.35, 1, .8, .25]), .5 - .22 * j) for j in range(4)] # and those round the radio clap to it
    for k, g, p in ((37.6, .8, -.6), (38.9, .5, -.5), (45.75, 1.0, -.6), (50.9, .8, -.6), (55.7, .5, -.6)): m.add(swish(.55, 220, 1500), at(k) - .25, g, p)
    m.add(swish(.4, 300, 1900), at(53.35) - .2, .5, .3); m.add(swish(.42, 300, 2000), at(56.5) - .2, .6, -.2); m.add(swish(.5, 200, 900, .7), at(59.7) - .35, .8, 0); m.add(swish(.5, 700, 220, .3), at(60.3) - .1, .55, 0)
    for k in (65.95, 66.3): t = T(.14 if k < 66 else .3); m.add(bp(sum(np.sign(np.sin(2 * np.pi * q * t)) for q in (352, 443)), 280, 2400) * np.clip(t * 90, 0, 1) * np.clip((t[-1] - t) * 40, 0, 1), at(k), .16, -.5) # (so long)
    for i, k in enumerate(feet('cowboy', 63.95, 68, [64.1, 64.45, 65.2, 65.9, 66.6, 67.3])): m.add(step(60 + i, 1.0 if i > 1 else 1.3), at(k), 1.2, .05 if i % 2 else -.05)
    # up the step, the door, the room round him; out again
    t = T(.7); door = (np.sin(2 * np.pi * 74 * t) * np.exp(-t * 16) + bp(noise(len(t)), 300, 2600) * np.exp(-t * 26) * .7); hinge = lambda: (lambda t: room(np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, .3, t[-1]], [310, 520, 280]) * (1 + .03 * np.sign(np.sin(2 * np.pi * 31 * t)))) / SR) * np.exp(-t * 3) * .12))(T(at(1.4)))
    m.add(hinge(), at(71.2), .7); m.add(room(door), at(72.7), .8); m.add(hinge(), at(99.9), .6); t = T(at(29.4)); m.add((bp(noise(len(t)), 90, 420) * .11 + np.sin(2 * np.pi * 120 * t) * .012) * np.clip(t * 4, 0, 1) * np.clip((t[-1] - t) * 4, 0, 1), at(71.6), .8)
    for i, k in enumerate(feet('cowboy', 68, 79.9, [68.4 + 1.12 * j for j in range(11)])): m.add(room(step(20 + i)) if k > 71.8 else step(20 + i, .9), at(k), 1.25, .05 if i % 2 else -.05)
    for i, k in enumerate(feet('cowboy', 94.6, 103.2, [95.3 + 1.0 * j for j in range(8)])): m.add(room(step(40 + i)) if k < 100.9 else step(40 + i, .9), at(k), 1.2, .05 if i % 2 else -.05)
    m.add(room(clip('draw1')), at(80.95), 1.1)
    for i in range(6): u = i / 6; k = 82 + 2.75 * (np.sqrt(u / 2) if u < .5 else 1 - np.sqrt((1 - u) / 2)); m.add(room(clip(f'spin{i % 3 + 1}')), at(k), .36); m.add(swish(.26, 600, 2400), at(k) - .12, .28)
    m.add(swish(.5, 420, 1900), at(85.68) - .25, .34); m.add(room(clip('snap1')), at(86.24), .95); m.add(room(clip('rack1')), at(87.1), 1.25)
    for i, k in enumerate(SHOTS): m.add(room(clip(f'shot{i + 1}'), .5), at(k), 2.0 if i < 2 else 2.3); m.add(room(clip(f'brass{i + 1}')), at(k) + .34 + .05 * i, 1.1, .5 - .3 * i); m.add(paper(120 + i, .1), at(k) + .03, .7)
    m.add(bp(noise(int(.6 * SR)), 1800, 6500) * np.interp(T(.6), [0, .15, .6], [0, 1, 0]), at(93.45), .15); m.add(paper(140, .12), at(94.0), .4); m.add(paper(141, .1), at(94.9), .3) # he blows the smoke away; his hat
    # he throws it: air, and the slap of it in another man's hand; cloth
    m.add(swish(.52, 380, 2100, .55), at(102.6), .8, -.1); m.add(clip('snap1'), at(103.8) - .01, .9, .05); m.add(clip('draw1'), at(108.84), .3, .1); m.off = at(48)
    # the man in the suit and his car: a chirp, the door, the starter, twelve cylinders
    for d in (0, .165): t = T(.055); m.add(np.sin(2 * np.pi * 2350 * t) * np.clip((.055 - t) * 200, 0, 1) * np.clip(t * 400, 0, 1), at(57.2) + d, .22, .2)
    for i, k in enumerate(q - 48 for q in feet('suit', 103.8, 108.9, (104.6, 105.3, 106.0, 106.7))): t = T(.1); m.add(bp(noise(len(t)), 700, 4800) * np.exp(-t * 80) + np.sin(2 * np.pi * 210 * t) * np.exp(-t * 90) * .5, at(k), 1.1, -.1)
    t = T(.35); m.add(bp(noise(len(t)), 500, 5000) * np.exp(-t * 70), at(58.94), 1.5); m.add(bp(noise(len(t)), 200, 1800) * np.exp(-t * 34) + np.sin(2 * np.pi * 62 * t) * np.exp(-t * 20) * 1.1, at(61.98), 1.15)
    t = T(.34); m.add(np.sin(2 * np.pi * np.cumsum(190 + 40 * np.sin(2 * np.pi * 11 * t)) / SR) * .25 * np.clip((.34 - t) * 20, 0, 1) * np.clip(t * 60, 0, 1), at(61.98), .75)
    rp = curve([(62.45, 900), (62.75, 4700), (63.1, 2300), (63.3, 3900), (63.65, 2200), (63.95, 4200), (64.1, 5600), (65.7, 8600), (65.85, 6500), (68.2, 8700), (68.35, 6900), (71.4, 8600), (71.55, 7100), (80, 8500)], 62.45, 80); lo = curve([(62.45, 1), (62.8, 1), (63, .1), (63.2, .7), (63.5, .15), (63.8, .7), (64, 1), (65.7, 1), (65.76, .15), (65.9, 1), (68.2, 1), (68.26, .15), (68.4, 1), (71.4, 1), (71.46, .15), (71.6, 1), (80, 1)], 62.45, 80); e3 = engine(rp, lo, 12, 5, 1.8); k = K(e3, 62.45)
    m.add(doppler(e3, np.interp(k, [62.45, 64, 65.1, 66, 66.01, 70, 71.2, 73, 76, 80], [4.5, 5, 2.4, 9, 5, 4.6, 5.4, 26, 110, 300])) * np.interp(k, [62.45, 62.55, 76, 79.5], [0, 1, 1, 0]), at(62.45), 2.3, 0); m.add(screech(at(1.9), 1100, 12), at(64), .34, .1); m.add(swish(.5, 260, 2800), at(65.1) - .25, 1.0, .2)
    # the sign: it's quiet there but for the sea and the grass
    w = wash(int(at(13) * SR), 11); k = K(w, 73); m.add(w * np.interp(k, [73, 76, 84, 86], [0, 1, .8, 0]), at(73), .5); t = T(at(12)); m.add(np.sin(2 * np.pi * 4380 * t) * np.maximum(0, np.sin(2 * np.pi * 21 * t)) ** 2 * (np.sin(2 * np.pi * 1.7 * t) > -.2) * np.interp(t, [0, 2, t[-1] - 1, t[-1]], [0, 1, 1, 0]), at(74), .012, .4)
    m.add(swish(at(3.6), 160, 1800, .6), at(71.6), .6); return m.x
def master(track, seen): # the song, its quiet stretches lifted a little; what is seen lies under it, and it steps back a little for the three shots. (The highest peak, between the samples too, stays a little over a decibel under full, so no player's converter or packed file clips)
    from scipy.signal import resample_poly; r = np.sqrt(np.convolve((seen ** 2).mean(0), np.ones(4800) / 4800, 'same') + 1e-9); seen = seen * np.minimum(1, .16 / r) ** .35; duck = np.ones(N)
    for k in SHOTS: i = int((at(k) + PRE) * SR); n = int(.3 * SR); duck[i - 200:i] = np.linspace(1, .55, 200); duck[i:i + n] = .55 + .45 * np.linspace(0, 1, n) ** 1.4
    rt = np.sqrt(np.convolve((track ** 2).mean(0), np.hanning(48000) / np.hanning(48000).sum(), 'same') + 1e-9); track = track * np.clip((.2 / rt) ** .32, 1, 1.5); k = np.arange(N) / SR / B - PRE / B; seen = seen * np.interp(k, [16, 18, 27, 30, 32], [1, .78, .78, .9, 1])
    x = track * duck + seen; x = np.vstack([bp(c, 25) for c in x]); a = .78; x = np.where(abs(x) > a, np.sign(x) * (a + (1.02 - a) * np.tanh((abs(x) - a) / (1.02 - a))), x); x *= .87 / max(abs(resample_poly(c, 4, 1)).max() for c in x); return x
def report(a, b): # what each stretch is made of, so the balance can be read where it can't be heard
    for k in range(0, 132, 4): i, j = int((at(k) + PRE) * SR), int((at(k + 4) + PRE) * SR); q = lambda x: 20 * np.log10(np.sqrt((x[:, i:j] ** 2).mean()) + 1e-6); print(f'{k:3d}-{k + 4:<3d} song {q(a):6.1f} dB  noises {q(b):6.1f} dB  noises peak {abs(b[:, i:j]).max():.2f}')
if __name__ == '__main__':
    a = np.zeros((2, N)); y = song.cut(); n = min(N, y.shape[1]); a[:, :n] = y[:, :n]
    if '--noise' in sys.argv: a *= 0
    b = noises() * .36 if '--music' not in sys.argv else np.zeros((2, N)); y = master(a, b); import wave
    w = wave.open(sys.argv[2], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y.T, -1, 1) * 32767).astype('<i2').tobytes()); w.close(); print('length', round(y.shape[1] / SR, 3), 'peak', round(float(abs(y).max()), 3)); report(a, b)
