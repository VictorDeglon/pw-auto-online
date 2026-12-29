#!/usr/bin/env python3
"""The schools' mascots, words and marks, drawn as stacked outlines: the lowest first, each a colour of its own. One drawing serves for all of it: paint on a block wall, plates of cut metal one on
another, vinyl on a fence, a stencil on a court. Every school, team and name here is made up.
  python3 tools/world/towns/schoolart.py FONTS [--look OUT.png]     FONTS: a folder with Graduate-Regular, Anton-Regular, Fredoka, BarlowCondensed-Bold, AlfaSlabOne-Regular, LilitaOne-Regular (.ttf, all SIL OFL)
Writes src/world/towns/ring/artdata.js: key -> [width, height, [[colour, which plate it is from the wall out, shape packed as in ringletters.py], ...]] (a key with ~ before it: the same with nothing under anything else, for a floor), in the drawing's own units, y up. src/world/towns/ring/art.js draws with it.
Needs fonttools and shapely 2.1; a few seconds."""
import sys, os, re, math
import shapely
from shapely import Polygon, LineString, unary_union
from shapely.affinity import scale, translate, rotate
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ringletters as RL
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')

# ---- drawing: a path is words. M x y start, L x y ... corners, C a b c a curve, Q a b, S x y ... a soft line through all of them, Z closed. half(): the right half from the middle line (x = 0), mirrored
def path(s):
    t = re.findall(r'[A-Za-z]|-?\d+(?:\.\d+)?', s); P, i, c = [], 0, 'L'
    def num(n): nonlocal i; v = [float(x) for x in t[i:i + n]]; i += n; return v
    while i < len(t):
        if t[i].isalpha(): c = t[i]; i += 1
        if c == 'Z': break
        if c in 'ML': P.append(tuple(num(2)))
        elif c == 'C': a = P[-1]; q = num(6); P += [tuple((1 - u) ** 3 * a[k] + 3 * (1 - u) ** 2 * u * q[k] + 3 * (1 - u) * u * u * q[2 + k] + u ** 3 * q[4 + k] for k in (0, 1)) for u in (j / 10 for j in range(1, 11))]
        elif c == 'Q': a = P[-1]; q = num(4); P += [tuple((1 - u) ** 2 * a[k] + 2 * (1 - u) * u * q[k] + u * u * q[2 + k] for k in (0, 1)) for u in (j / 8 for j in range(1, 9))]
        elif c == 'S':
            q = [P[-1]]
            while i < len(t) and not t[i].isalpha(): q.append(tuple(num(2)))
            for j in range(len(q) - 1):
                a, b, d, e = q[max(0, j - 1)], q[j], q[j + 1], q[min(len(q) - 1, j + 2)]; n = max(3, min(12, int(math.dist(b, d) / 13)))
                P += [tuple(0.5 * (2 * b[k] + (d[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * u * u + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * u ** 3) for k in (0, 1)) for u in (m / n for m in range(1, n + 1))]
    return P
def shape(*s): return unary_union([Polygon(path(q)).buffer(0) for q in s])
def half(*s): g = shape(*s); return unary_union([g, scale(g, -1, 1, origin=(0, 0))]).buffer(0.6).buffer(-0.6)
def line(s, w): return LineString(path(s)).buffer(w / 2, quad_segs=4)
def ell(x, y, a, b=None): return scale(shapely.Point(x, y).buffer(1, quad_segs=9), a, b or a, origin=(x, y))
def fat(g, k): return g.buffer(k, join_style='mitre', mitre_limit=2.2) if k < 0 else g.buffer(k, quad_segs=5)
def star(x, y, r, n=5, k=0.42, a=-90): return Polygon([(x + math.cos(math.radians(a + 180 * i / n)) * (r if i % 2 == 0 else r * k), y + math.sin(math.radians(a + 180 * i / n)) * (r if i % 2 == 0 else r * k)) for i in range(2 * n)])

NAVY, SKY, SILVER, WHITE, TAN, CREAM, GOLD = '#14263f', '#2f64a0', '#c3cad0', '#f3f0e6', '#b98d5a', '#efe3c8', '#e6ae3a'
ART = {}
def keep(key, layers, rim=None, rim2=None):
    """layers: (colour, shape) from the bottom up; rim: a band of a colour round it all, rim2 one more round that"""
    all_ = unary_union([g for _, g in layers]); all_ = unary_union([Polygon(p.exterior) for p in RL.polys(all_)]); out = []
    if rim: out.append((rim[0], fat(all_, rim[1])))
    if rim2: out.insert(0, (rim2[0], fat(all_, rim[1] + rim2[1])))
    ART[key] = [(c, g) for c, g in out + layers if not g.is_empty]

# ---- the high school's coyote: head low, looking straight at you
def coyote():
    head = half('M 0 232 L 62 246 L 118 176 S 172 96 246 22 L 292 128 S 318 190 322 246 L 398 352 L 352 372 L 440 494 L 378 504 L 430 628 L 340 622 L 352 736 L 262 706 L 226 800 S 176 868 118 924 L 60 962 L 0 972 Z')
    back = half('M 0 250 L 66 262 L 122 330 L 60 420 L 74 520 L 40 640 L 0 660 Z')
    ear = half('M 126 236 L 236 78 L 262 160 L 268 250 L 206 318 Z'); tuft = half('M 142 250 L 206 188 L 216 258 L 236 226 L 244 262 L 206 312 Z')
    side = half('M 322 268 L 372 350 L 316 348 L 402 474 L 336 470 L 392 596 L 312 582 L 322 694 L 250 660 L 262 560 L 292 470 L 262 392 L 286 330 Z')
    face = half('M 0 668 L 46 646 L 78 548 L 150 506 L 232 500 L 268 548 L 232 640 L 246 672 L 206 780 L 112 896 L 56 936 L 0 944 Z')
    brow = half('M 44 470 L 74 424 L 176 372 L 292 316 L 262 414 L 236 392 L 128 430 L 88 520 Z')
    eye = half('M 94 502 L 126 442 L 238 402 L 226 462 L 170 494 Z'); iris = half('M 136 480 L 150 450 L 214 426 L 204 456 L 168 476 Z'); pupil = ell(178, 453, 11, 15).union(ell(-178, 453, 11, 15))
    nose = half('M 0 742 L 62 734 L 92 758 L 84 800 L 40 846 L 0 852 Z'); shine = half('M 14 758 L 58 752 L 68 768 L 40 778 L 14 776 Z')
    mouth = half('M 0 846 L 9 846 L 12 878 L 74 884 L 140 832 L 108 892 L 52 912 L 0 908 Z'); fang = half('M 66 880 L 92 868 L 78 914 Z')
    keep('coyote', [(NAVY, head), ('#a9814f', fat(head, -17)), ('#7d5c38', side), ('#5b442d', back.union(ear)), (CREAM, face.union(tuft)), ('#cdb489', half('M 0 690 L 34 668 L 60 740 L 0 740 Z')), (NAVY, brow.union(eye).union(nose).union(mouth)), (GOLD, iris), (NAVY, pupil), ('#7f93a8', shine), (WHITE, fang)], (WHITE, 15), (NAVY, 13))
    pad = shape('M 0 -34 S 58 -8 92 52 74 104 26 92 0 86 -26 92 -74 104 -92 52 -58 -8 0 -34 Z'); toes = unary_union([rotate(ell(x, y, a, b), r, origin=(x, y)) for x, y, a, b, r in ((-104, -44, 27, 40, -24), (-42, -104, 28, 44, -8), (42, -104, 28, 44, 8), (104, -44, 27, 40, 24))])
    claws = shape('M -128 -96 L -112 -86 L -124 -80 Z', 'M -52 -166 L -38 -150 L -50 -148 Z', 'M 52 -166 L 38 -150 L 50 -148 Z', 'M 128 -96 L 112 -86 L 124 -80 Z'); keep('paw', [(NAVY, pad.union(toes).union(claws))])

# ---- the middle school's hawk, in profile, its feathers blown back
def hawk():
    head = shape('M 612 556 S 566 640 596 742 L 612 832 L 522 772 L 498 902 L 424 792 L 338 930 L 318 780 L 196 868 L 226 718 L 82 742 L 164 616 L 24 566 L 152 498 L 38 384 L 192 372 L 118 222 L 292 262 L 286 122 S 420 122 520 168 612 238 660 312 L 700 420 Z')
    dark = shape('M 604 330 S 560 236 470 198 380 172 316 168 L 330 296 L 176 270 L 246 402 L 112 412 L 214 508 L 104 564 L 236 604 L 172 700 L 292 678 L 268 800 L 372 716 L 356 846 L 440 724 S 420 610 470 520 540 440 604 420 Z')
    mid = shape('M 560 316 S 500 246 410 226 L 420 330 L 300 330 L 366 430 L 240 440 L 344 520 L 262 572 L 372 594 L 330 668 L 440 630 S 440 540 500 478 L 570 440 Z')
    pale = shape('M 590 470 S 520 520 500 600 510 690 528 740 L 578 772 S 552 640 598 552 Z')
    beak = shape('M 636 330 S 720 296 800 338 860 410 868 480 848 560 828 604 L 802 540 S 770 500 716 504 L 604 526 S 596 420 636 330 Z'); low = shape('M 604 540 L 730 522 L 776 552 S 736 604 676 606 640 596 608 570 Z'); cere = shape('M 636 334 S 690 316 716 344 S 726 420 690 486 L 606 512 S 600 420 636 334 Z'); hi = shape('M 726 338 S 800 356 832 430 S 800 392 730 384 Z'); hole = rotate(ell(686, 392, 17, 9), 24, origin=(686, 392))
    brow = shape('M 420 332 L 628 384 L 640 430 L 572 420 L 470 404 Z'); eye = shape('M 470 402 L 586 424 S 582 470 540 474 496 456 470 402 Z'); iris = ell(544, 442, 23, 21); pupil = ell(548, 441, 11, 11)
    K, T, P = '#10332f', '#2f6a62', '#e9dfc6'
    keep('hawk', [(K, unary_union([head, beak, low])), ('#8d4a2b', fat(head, -16)), ('#6b3520', dark), (T, mid), (P, pale), (GOLD, fat(beak, -12)), ('#c98a26', fat(low, -9)), ('#f0cd6e', cere), ('#fbe7ae', hi), (K, unary_union([brow, eye, hole])), ('#f2c94c', iris), (K, pupil), (WHITE, ell(555, 433, 5))], (WHITE, 14), (K, 12))

# ---- the elementary schools': rounder, kinder
def fox():
    head = half('M 0 296 S 60 268 128 262 L 176 176 S 214 100 268 46 S 330 130 352 236 L 366 372 S 420 470 452 520 S 380 610 300 676 S 180 800 92 868 S 30 902 0 904 Z')
    ear = half('M 196 246 S 226 160 262 106 S 302 170 314 254 L 318 318 S 262 262 196 246 Z'); inner = half('M 226 254 S 246 200 264 162 S 288 210 292 268 L 294 292 S 262 266 226 254 Z')
    cheek = half('M 0 700 S 40 640 60 560 130 500 214 520 S 330 540 420 524 S 360 604 286 656 S 170 780 84 846 S 26 878 0 880 Z'); snout = half('M 0 380 S 40 420 46 520 40 640 0 716 Z')
    eye = half('M 112 494 S 140 430 186 428 238 460 236 492 S 200 520 170 516 128 506 112 494 Z'); shine = ell(194, 458, 13).union(ell(-168, 458, 13)); nose = half('M 0 752 S 52 742 74 772 48 826 0 838 Z'); gl = ell(-22, 770, 14, 7); mouth = line('M -86 846 Q -36 892 0 852 Q 36 892 86 846', 11)
    keep('fox', [('#3b1a12', head), ('#d2602a', fat(head, -15)), ('#3b1a12', ear), ('#f0c9a0', inner), ('#e57f3f', snout), ('#fbf1dd', cheek), ('#b04a1e', half('M 236 420 L 330 388 L 382 470 S 316 500 268 492 S 262 452 236 420 Z')), ('#2a1310', unary_union([eye, nose, mouth])), (WHITE, shine), ('#8d6a60', gl)], (WHITE, 15), ('#8c3a2e', 13))

def quail():
    body = shape('M 486 268 S 566 262 612 318 616 392 600 430 640 520 632 620 560 760 420 806 L 330 822 S 210 830 120 888 L 40 930 L 74 860 S 130 780 176 700 230 560 330 470 S 396 420 408 372 408 290 486 268 Z')
    breast = shape('M 590 432 S 624 520 614 610 552 730 440 780 420 700 440 600 480 500 520 456 Z'); belly = shape('M 598 596 S 560 716 432 776 L 372 792 S 388 700 430 640 500 590 598 596 Z')
    wing = shape('M 420 470 S 480 560 440 650 340 740 220 770 L 104 846 S 160 760 210 690 280 520 420 470 Z'); wing2 = shape('M 404 520 S 424 580 392 640 L 220 744 S 300 660 330 590 S 370 540 404 520 Z')
    cap = shape('M 416 344 S 430 284 492 276 572 280 602 330 L 540 330 S 470 330 416 344 Z'); mask = shape('M 470 350 S 520 336 580 348 L 612 372 S 604 424 566 446 S 500 440 470 350 Z'); stripe = shape('M 416 348 S 460 330 540 334 L 600 336 L 604 350 S 520 344 474 356 S 500 440 570 452 L 596 440 L 602 462 S 520 474 470 430 S 440 380 416 348 Z')
    beak = shape('M 604 352 S 650 354 672 386 L 640 396 L 608 400 Z'); eye = ell(536, 364, 15); knot = shape('M 512 280 S 520 200 560 142 S 620 92 668 112 S 676 180 626 206 S 560 226 536 282 Z'); legs = line('M 372 800 L 384 900 L 440 914', 17).union(line('M 384 900 L 352 924', 15)).union(line('M 452 780 L 470 892 L 528 904', 17)).union(line('M 470 892 L 436 914', 15))
    scales = unary_union([line(f'M {x - 21} {y - 8} Q {x} {y + 20} {x + 21} {y - 8}', 6) for x, y in ((560, 640), (512, 640), (464, 652), (536, 676), (488, 684), (440, 696), (508, 716), (460, 730), (416, 742))])
    K = '#1c2733'; keep('quail', [(K, unary_union([fat(body, 13), fat(knot, 11), fat(beak, 9), fat(legs, 7)])), ('#8a95a3', body), ('#6f8fb2', breast), ('#e8d9b4', belly), ('#5d6774', wing), ('#463d38', wing2), ('#6a4a30', cap), (K, unary_union([mask, knot, scales])), ('#33485f', shape('M 560 196 S 590 140 642 132 S 610 190 560 196 Z')), (WHITE, stripe), ('#3a3a3c', beak), ('#c78b3a', legs), (WHITE, eye), (K, ell(540, 364, 9))], (WHITE, 14), ('#3b6d9a', 12))

def owl():
    body = half('M 0 210 S 90 214 150 180 L 268 96 S 262 190 290 262 S 366 400 370 560 330 760 220 860 100 918 0 922 Z'); wing = half('M 300 380 S 404 500 392 660 330 800 236 858 S 288 740 290 620 286 480 300 380 Z')
    disc = half('M 0 330 S 60 250 150 252 280 320 276 430 200 548 116 544 30 500 0 440 Z'); disc2 = half('M 0 360 S 66 284 146 286 244 344 242 426 180 512 118 510 40 470 0 420 Z'); brow = half('M 0 372 S 60 286 160 246 L 262 136 S 262 240 210 288 S 90 330 0 440 Z')
    eye = ell(136, 398, 66).union(ell(-136, 398, 66)); iris = ell(136, 398, 54).union(ell(-136, 398, 54)); pup = ell(130, 400, 31).union(ell(-130, 400, 31)); sh = ell(146, 380, 12).union(ell(-114, 380, 12)); beak = half('M 0 432 S 34 440 42 478 24 528 0 552 Z'); belly = half('M 0 580 S 110 560 196 590 S 230 700 180 800 90 880 0 884 Z')
    chev = unary_union([line(f'M {x - 34} {y - 12} L {x} {y + 18} L {x + 34} {y - 12}', 12) for y, xs in ((640, (-120, -40, 40, 120)), (704, (-80, 0, 80)), (766, (-120, -40, 40, 120)), (826, (-60, 0, 60))) for x in xs]).intersection(belly); feet = unary_union([ell(x, 914, 24, 30) for x in (-126, -84, -42, 42, 84, 126)]); twig = shape('M -400 926 L -140 912 L 160 920 L 410 900 L 420 930 L 150 958 L -160 954 L -396 962 Z')
    leaf = unary_union([shape('M 330 900 S 380 850 450 850 S 440 910 372 926 Z'), shape('M -340 940 S -410 900 -470 922 S -440 974 -370 966 Z')]); K = '#2c2418'
    keep('owl', [(K, unary_union([fat(body, 0), fat(wing, 6), fat(twig, 8), fat(leaf, 8)])), ('#7a5a38', fat(body, -14)), ('#5a4129', fat(wing, -6)), ('#6b4a2c', twig), ('#566a48', leaf), ('#e6d3a8', belly), ('#8d6a42', chev), ('#f2e6c8', disc), ('#d9bf8c', disc.difference(disc2)), ('#4a3422', brow), (K, eye), ('#f0b429', iris), (K, pup), (WHITE, sh), ('#d98e2b', beak), ('#e0a53f', feet)], (WHITE, 14), ('#566a48', 13))

def bobcat():
    head = half('M 0 226 S 70 206 132 214 L 196 124 L 268 14 L 268 120 S 326 200 332 292 L 372 398 L 446 470 L 392 492 L 452 590 L 378 588 L 420 700 L 324 676 L 330 772 L 236 736 S 170 832 92 862 0 876 0 876 Z')
    ear = half('M 178 232 L 250 74 L 264 128 S 300 210 300 286 Z'); inn = half('M 206 240 L 244 156 S 276 220 278 268 Z'); ruff = half('M 334 330 L 370 412 L 420 466 L 356 480 L 420 572 L 344 560 L 388 668 L 300 640 L 306 738 L 232 702 S 296 600 300 500 334 330 334 330 Z')
    muz = half('M 0 552 S 50 556 110 560 S 214 596 208 676 140 790 80 826 0 848 0 848 Z'); mark = half('M 0 246 L 26 250 L 20 372 L 0 392 Z', 'M 52 244 L 92 236 L 82 340 L 58 372 Z', 'M 122 240 L 158 250 L 142 326 L 112 352 Z'); streak = half('M 250 476 L 372 508 L 268 516 Z', 'M 244 540 L 366 598 L 252 582 Z', 'M 230 604 L 336 682 L 232 646 Z')
    lid = half('M 48 486 L 90 424 L 206 362 L 288 352 L 270 420 L 208 408 L 118 452 L 92 530 Z'); eye = half('M 88 508 L 122 452 L 224 416 L 244 452 S 200 500 150 512 Z'); iris = half('M 124 492 L 142 458 L 218 434 L 226 454 S 190 490 152 496 Z'); pup = half('M 172 450 L 188 444 L 190 484 L 176 490 Z')
    nose = half('M 0 604 L 66 602 S 80 628 58 650 L 14 684 L 0 686 Z'); mouth = half('M 0 680 L 8 680 L 9 716 S 60 752 118 712 S 70 776 0 746 Z'); chin = half('M 0 770 S 40 776 66 768 S 40 830 0 832 Z'); dots = unary_union([ell(s * x, y, 6) for s in (-1, 1) for x, y in ((96, 652), (128, 640), (116, 676), (150, 668))])
    K = '#2a1a10'; keep('bobcat', [(K, head), ('#c4884a', fat(head, -16)), (K, ear), ('#e8cfa2', inn.union(ruff)), ('#8a5a30', mark.union(streak)), ('#f4e8cf', muz), (K, unary_union([lid, eye, nose, mouth, dots])), ('#cfd06a', iris), (K, pup), ('#a4604a', fat(nose, -9)), (WHITE, chin), (WHITE, half('M 58 742 L 84 736 L 70 772 Z'))], (WHITE, 14), ('#7b4a2d', 13))

def roadrunner():
    body = shape('M 700 300 S 760 262 812 276 836 312 826 344 780 372 762 440 700 560 560 610 400 600 300 566 L 60 470 L 4 372 L 120 400 S 260 430 360 420 520 420 600 392 650 340 700 300 Z')
    crest = shape('M 706 300 L 640 262 L 700 268 L 652 206 L 736 244 L 716 168 L 790 246 L 812 280 L 740 320 Z'); beak = shape('M 812 286 S 900 288 992 316 S 1000 330 984 336 S 900 330 826 340 Z'); mouth = line('M 836 316 Q 910 312 980 326', 6)
    tail = shape('M 330 470 L 20 356 L -60 250 L 70 320 L 30 230 L 180 340 L 380 420 Z'); wing = shape('M 640 420 S 560 540 430 540 S 300 500 220 440 S 380 450 470 430 S 580 420 640 420 Z'); wing2 = shape('M 590 452 S 530 516 440 516 S 350 486 300 462 S 400 474 470 460 S 540 450 590 452 Z'); belly = shape('M 742 420 S 700 540 570 590 460 594 430 584 S 560 560 640 480 S 700 430 742 420 Z')
    legs = unary_union([line('M 520 590 L 640 690 L 560 800', 26), line('M 560 800 L 470 836', 20), line('M 560 800 L 610 850', 20), line('M 450 590 L 380 700 L 230 716', 26), line('M 230 716 L 160 676', 20), line('M 230 716 L 176 772', 20)])
    eye = ell(776, 310, 17); patch = shape('M 760 286 L 716 306 L 748 322 L 792 330 Z'); spots = unary_union([rotate(ell(x, y, 15, 5), 24, origin=(x, y)) for x, y in ((700, 392), (668, 424), (712, 430), (636, 452), (680, 462), (600, 484), (648, 494), (612, 524), (570, 520), (578, 556))])
    dust = unary_union([shape('M 90 860 L 420 850 L 700 866 L 420 874 Z'), shape('M -40 640 L 120 634 L 120 646 Z'), shape('M -90 560 L 60 552 L 60 566 Z')]); K = '#15263a'
    keep('roadrunner', [(K, unary_union([fat(body, 11), fat(crest, 10), fat(beak, 9), fat(tail, 10), fat(legs, 8)])), ('#4d6b86', tail), ('#7f98ad', body), ('#31577f', crest), ('#f0e6cf', belly), ('#5a4632', spots), ('#31577f', wing), ('#8fb0c9', wing2), ('#3b4650', beak), (K, mouth), ('#d9752b', patch), (WHITE, eye), (K, ell(781, 310, 9)), ('#e0a53f', legs), ('#c9b48a', dust)], (WHITE, 14), ('#31577f', 12))

def acorn():
    nut = half('M 0 400 L 250 400 S 262 560 190 700 70 830 0 880 Z'); cap = half('M 0 180 S 150 176 250 250 300 350 290 404 270 440 0 446 Z'); stem = shape('M -26 200 S -30 120 20 60 L 66 78 S 30 130 30 200 Z'); net = unary_union([line(f'M {x} 150 L {x + 260} 460', 11) for x in range(-560, 320, 74)] + [line(f'M {x} 150 L {x - 260} 460', 11) for x in range(-300, 600, 74)]).intersection(fat(cap, -8))
    leafs = shape('M 40 150 S 130 40 230 70 S 250 20 330 40 S 350 -10 440 20 S 400 90 350 100 S 360 160 280 160 S 180 220 40 176 Z'); vein = line('M 50 160 Q 220 110 420 30', 9); hi = shape('M -190 470 S -196 600 -120 716 S -150 600 -150 470 Z'); K = '#2f2a1c'
    face = unary_union([ell(-78, 560, 21, 27), ell(78, 560, 21, 27), line('M -62 646 Q 0 706 62 646', 15)]); keep('acorn', [(K, unary_union([fat(nut, 13), fat(cap, 13), fat(stem, 11), fat(leafs, 11)])), ('#5d6b58', leafs), ('#90a184', vein), ('#7a5530', stem), ('#c98b45', nut), ('#e6b877', hi), ('#8a5f36', cap), ('#64432a', net), (K, face), (WHITE, ell(-72, 550, 7).union(ell(84, 550, 7))), ('#e59a76', ell(-132, 626, 24, 16).union(ell(132, 626, 24, 16)))], (WHITE, 14), ('#5d6b58', 12))

def wren():
    body = shape('M 640 250 S 730 236 770 300 776 380 750 430 740 560 640 660 500 720 400 690 300 620 280 560 L 210 420 L 150 210 L 236 200 L 330 440 S 420 420 500 380 560 280 640 250 Z'); belly = shape('M 762 380 S 752 540 640 644 500 704 420 684 S 540 600 600 500 660 400 762 380 Z'); wing = shape('M 590 440 S 560 580 440 620 340 600 300 540 S 400 520 470 470 540 430 590 440 Z'); beak = shape('M 768 306 Q 860 318 910 356 Q 840 352 768 344 Z')
    bars = unary_union([line(f'M {330 + i * 46} {530 - i * 10} L {356 + i * 46} {600 - i * 12}', 11) for i in range(5)] + [line(f'M {160 + i * 22} {236 + i * 52} L {236 + i * 22} {222 + i * 52}', 11) for i in range(4)]); brow = shape('M 650 296 S 710 270 756 300 L 748 312 S 700 292 650 310 Z'); legs = line('M 520 700 L 530 800 L 590 812', 15).union(line('M 600 670 L 624 780 L 684 790', 15)); K = '#33201a'
    keep('wren', [(K, unary_union([fat(body, 12), fat(beak, 8), fat(legs, 6)])), ('#a5623a', body), ('#f3e6cc', belly), ('#7d4427', wing), ('#4f2a1b', bars), ('#f3e6cc', brow), ('#4a3a30', beak), (K, ell(716, 322, 13)), (WHITE, ell(721, 317, 4)), ('#7a5a48', legs)], (WHITE, 13), ('#8f5236', 11))

def badge(): # the fire station's: a cross with flared arms, a ring, two crossed axes over it
    arm = half('M 0 -40 L 66 -120 S 130 -300 210 -420 S 100 -470 0 -470 Z'); cross = unary_union([rotate(arm, a, origin=(0, 0)) for a in (0, 90, 180, 270)] + [ell(0, 0, 250)]); inner = fat(cross, -24); axe = shape('M -16 -190 L 16 -190 L 16 230 L -16 230 Z', 'M 12 -186 S 90 -210 128 -150 S 110 -70 12 -96 Z', 'M -14 -176 L -76 -152 L -76 -128 L -14 -110 Z'); axes = unary_union([rotate(axe, a, origin=(0, 20)) for a in (45, -45)]) # (the second is the same axe turned: both edges look out)
    G = '#d5a640'; R = '#8f2018'; keep('badge', [(G, cross), (R, inner), (G, ell(0, 0, 216)), ('#1d1b1a', ell(0, 0, 196)), (WHITE, axes)], (WHITE, 12), ('#3a1410', 12))
for f in (coyote, hawk, fox, quail, owl, bobcat, roadrunner, acorn, wren, badge): f()

# ---- the words. face: a typeface of FONTS; lay: from the bottom up (colour, how much wider than the letters); arc: how far the ends hang
FACES = {'grad': ('Graduate-Regular.ttf', 0), 'anton': ('Anton-Regular.ttf', 0), 'fred': ('Fredoka.ttf', 700), 'way': ('BarlowCondensed-Bold.ttf', 0), 'slab': ('AlfaSlabOne-Regular.ttf', 0), 'lil': ('LilitaOne-Regular.ttf', 0)}
RL.Pen.fonts = RL.Fonts(sys.argv[1], FACES)
def text(t, face, px=200, track=0.02, arc=0, slant=0):
    p = RL.Pen(10, 10); p.text(t, 0, 0, px, face, None, track, arc); g = p.g; return shapely.affinity.skew(g, -slant, 0, origin=(0, 0)) if slant else g
def word(key, t, face, lay, px=200, track=0.02, arc=0, slant=0, under=None): g = text(t, face, px, track, arc, slant); g = g if under is None else g.union(under(g.bounds)); keep(key, [(c, fat(g, k) if k else g) for c, k in lay])
def swoosh(b): x0, y0, x1, y1 = b; return shape(f'M {x0 + 30} {y1 + 26} Q {(x0 + x1) / 2} {y1 + 6} {x1 - 10} {y1 + 18} Q {(x0 + x1) / 2} {y1 + 62} {x0 + 30} {y1 + 26} Z')
word('COYOTES', 'COYOTES', 'slab', [(NAVY, 24), (WHITE, 14), (SKY, 0)], arc=34, track=0.05); word('LV', 'LV', 'grad', [(NAVY, 26), (WHITE, 15), (SKY, 0)], px=420, track=-0.05)
word('HAWKS', 'HAWKS', 'anton', [('#10332f', 22), (WHITE, 13), ('#2f6a62', 0)], slant=10, track=0.05, under=swoosh)
for k, c, d in (('FOXES', '#d2602a', '#4a1d12'), ('OWLS', '#6f8a5c', '#2c2418'), ('BOBCATS', '#c4884a', '#2a1a10'), ('ROADRUNNERS', '#3a6ea0', '#15263a'), ('THE COVEY', '#5a86b4', '#1c2733'), ('LITTLE ACORNS', '#c98b45', '#2f2a1c'), ('WRENS', '#a5623a', '#33201a')): word(k, k, 'lil', [(d, 20), (WHITE, 12), (c, 0)], arc=26, track=0.04)
word('HOME OF THE', 'HOME OF THE', 'way', [(NAVY, 0)], px=120, track=0.12); word('GO COYOTES', 'GO COYOTES!', 'slab', [(NAVY, 0)], track=0.03)
# plain letters of cut metal for a wall: names, what a building is, its letter
PLAIN = ['LOMAS VERDES', 'HIGH SCHOOL', 'GRANITE CREEK', 'MIDDLE SCHOOL', 'SYCAMORE GLEN', 'QUAIL HOLLOW', 'LIVE OAK KNOLL', 'COPPER CANYON', 'MANZANITA MESA', 'CANYON WREN', 'ELEMENTARY SCHOOL', 'PRESCHOOL', 'GYMNASIUM', 'LIBRARY', 'STUDENT UNION', 'THEATRE', 'ADMINISTRATION', 'MULTIPURPOSE', 'CAFETERIA', 'MUSIC', 'SCIENCE', 'ART', 'KINDERGARTEN', 'SNACK BAR', 'STATION 58', 'FIRE STATION', *'ABCDEFGHJKLMNPRSTUV']
for t in PLAIN: word('=' + t, t, 'way', [('#ffffff', 0)], px=200, track=0.06)

def levels(lay): # a plate lies on whatever it covers a part of
    lv = []
    for i, (_, g) in enumerate(lay): lv.append(1 + max((lv[j] for j in range(i) if lay[j][1].intersection(g).area > 4), default=-1))
    return lv
def flat(lay):
    out, over = [], Polygon()
    for c, g in lay[::-1]: q = g.difference(over).buffer(-0.7).buffer(0.7); over = over.union(g.buffer(-0.3)); out.append((c, q))
    return [q for q in out[::-1] if not q[1].is_empty]
def write():
    out, tot = [], 0; todo = dict(ART); todo.update({'~' + k: flat(ART[k]) for k in ('coyote', 'LV', 'COYOTES', 'hawk')})
    for key, lay in todo.items():
        x0, y0, x1, y1 = unary_union([g for _, g in lay]).bounds; w, h = x1 - x0, y1 - y0; k = 1000 / max(w, h) if key[0] != '=' else 1.0; L = []; n = 0
        for (c, g), lv in zip(lay, levels(lay)): g = scale(translate(g, -x0, -y0), k, k, origin=(0, 0)); V, T, W = RL.mesh(g, () if key[0] == '~' else (3.2 * k,) if key[0] == '=' else (4.0,), 0.55 if key[0] != '=' else 0.4); n += len(T) + 2 * sum(map(len, W)); L.append(f'[0x{c[1:]},{lv},{RL.pack(V, T, W, h * k)!r}]')
        tot += n; out.append(f"  {key!r}: [{w * k:.1f}, {h * k:.1f}, [{', '.join(L)}]]"); print(f'{key}: {n}', end='; ')
    f = os.path.join(ROOT, 'src/world/towns/ring/artdata.js')
    with open(f, 'w', newline='\n') as q: q.write("// Written by tools/world/towns/schoolart.py: the schools' mascots, words and marks as stacked outlines, the lowest first [width, height, [[colour, plate, shape], ...]].\n// Our own drawings; letters from Alfa Slab One, Graduate, Anton, Lilita One and Barlow Condensed (SIL Open Font License 1.1).\nexport const ART = {\n" + ',\n'.join(out) + '\n};\n')
    print(f'\n{len(out)} drawings, {tot} triangles, {os.path.getsize(f) // 1024} KB')
def look(f, keys, cols=5, S=300):
    from PIL import Image, ImageDraw
    rows = (len(keys) + cols - 1) // cols; im = Image.new('RGB', (cols * S * 3, rows * S * 3), (176, 164, 142)); d = ImageDraw.Draw(im)
    for i, k in enumerate(keys):
        lay = ART[k]; x0, y0, x1, y1 = unary_union([g for _, g in lay]).bounds; q = S * 3 * 0.9 / max(x1 - x0, y1 - y0); ox = (i % cols + 0.5) * S * 3 - (x0 + x1) / 2 * q; oy = (i // cols + 0.5) * S * 3 - (y0 + y1) / 2 * q
        for c, g in lay:
            for p in RL.polys(g):
                m = Image.new('L', im.size, 0) if p.interiors else None
                if m is None: d.polygon([(ox + x * q, oy + y * q) for x, y in p.exterior.coords], fill=c)
                else:
                    e = ImageDraw.Draw(m); e.polygon([(ox + x * q, oy + y * q) for x, y in p.exterior.coords], fill=255); [e.polygon([(ox + x * q, oy + y * q) for x, y in r.coords], fill=0) for r in p.interiors]; im.paste(Image.new('RGB', im.size, c), (0, 0), m)
    im.resize((cols * S, rows * S), Image.LANCZOS).save(f)
if __name__ == '__main__':
    if '--look' in sys.argv: a = sys.argv.index('--look'); look(sys.argv[a + 1], sys.argv[a + 2].split(',') if len(sys.argv) > a + 2 else [k for k in ART if k[0] != '='])
    else: write()
