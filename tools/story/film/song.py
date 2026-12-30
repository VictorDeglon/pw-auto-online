#!/usr/bin/env python3
"""The film's track: our own "Bad Investment" (assets/music/Bad_Investment.m4a), cut to the film. python3 tools/story/film/song.py OUT.wav
The song is 138 a minute and its bar 0 starts PH seconds in. The pieces, in its bars: "Ha!" and the quiet build, the first chorus up to "when I walk right in",
the beat switch ("wait, wait, wait / cut that bass / one, two, three / get out my way"), two bars of the last chorus ("too good, too expensive"), and the outro
from "bad decision. Bad investment." to "No refunds". Every join is on a downbeat; what was ringing rings on under the next piece for a moment."""
import subprocess, sys, numpy as np  # (the second chorus carries the ride on the pickup)
SR = 48000; BPM = 138; BAR = 240 / BPM; PH = 0.195; PRE = 0.40  # PRE: what is heard before the film's first beat (cut.js T0)
PIECES = [(4, 8), (8, 16), (36, 44), (60, 64), (64, 68), (72, 77.6)]     # bars of the song
BEATS = [0, 16, 48, 80, 96, 112, 134.4]                                # where they fall in the film
def cut(src='assets/music/Bad_Investment.m4a'):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).T.astype(np.float64)
    out = np.zeros((2, int((PRE + BEATS[-1] * 60 / BPM + 1) * SR))); at = lambda b: PH + b * BAR
    for i, (a, b) in enumerate(PIECES):
        joined = i and PIECES[i - 1][1] == a                     # (the song simply goes on)
        early = PRE if i == 0 else 0.012; s0 = at(a) - early; late = 0.0 if i + 1 < len(PIECES) and PIECES[i + 1][0] == b else 0.22 if i + 1 < len(PIECES) else 0.0
        n0, n1 = int(round(s0 * SR)), int(round((at(b) + late - (0.012 if late == 0 and i + 1 < len(PIECES) else 0)) * SR)); p = x[:, n0:min(n1, x.shape[1])].copy(); n = p.shape[1]
        if i == 0: k = int(0.03 * SR); p[:, :k] *= np.linspace(0, 1, k) ** 2
        elif not joined: k = int(0.010 * SR); p[:, :k] *= np.sin(np.linspace(0, np.pi / 2, k)) ** 2
        if late: k = int((late + 0.02) * SR); p[:, -k:] *= np.exp(-np.linspace(0, 6, k)) * np.linspace(1, 0, k)   # the tail under the next downbeat
        if i + 1 == len(PIECES): k = int(0.5 * SR); p[:, -k:] *= np.linspace(1, 0, k) ** 1.5
        o = int(round((PRE + BEATS[i] * 60 / BPM - early) * SR)); out[:, o:o + n] += p[:, :out.shape[1] - o]
    return out
if __name__ == '__main__':
    import scipy.io.wavfile as W
    y = cut(); W.write(sys.argv[1], SR, y.T.astype(np.float32)); print('length %.2f s, peak %.2f, rms %.3f' % (y.shape[1] / SR, abs(y).max(), np.sqrt((y ** 2).mean())))
