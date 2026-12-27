#!/usr/bin/env python3
"""A person from the file the character editor saves:  python3 from_editor.py FILE.character.json [--name NAME] [--fast] [--game OUT.glb] [--stand]
Checks the file, writes $PEOPLE_OUT/../wanted/NAME.json, builds the person ($PEOPLE_OUT/NAME: skin, eyes, every hair, sewn clothes), and if asked puts them in a stance (NAME_stand, for shoot.sh) and makes the game's three files (OUT.glb, OUT_1.glb, OUT_2.glb)."""
import sys, os, json, re, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); RANGE = {'age': (16, 95), 'height': (1.3, 2.2), 'character': (0, 1.5), 'masculine': (-2, 2.5), 'lip_bow': (0, 4)}
def check(d):
    """The description with only what the builder knows, each number in its range; says what was wrong."""
    import hair; bad = []; num = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool) and v == v and abs(v) < 1e6; o = {'name': re.sub(r'[^a-z0-9_]', '_', str(d.get('name', 'someone')).lower())[:40] or 'someone', 'build_in_face': .1, 'seed': int(d.get('seed', 1))}
    for k, (a, b) in RANGE.items():
        if num(d.get(k)): o[k] = min(b, max(a, d[k]))
    for part, m in (('face', 6), ('build', 4), ('more', 1.6), ('expression', 1.2)): o[part] = {k: min(m, max(-m if part != 'expression' else 0, v)) for k, v in d.get(part, {}).items() if num(v) and re.fullmatch('[a-z_]+', k)}
    import measure; o['more'] = {k: v for k, v in o['more'].items() if k in measure.MORE}
    o['skin'] = {k: v for k, v in d.get('skin', {}).items() if num(v) or k in ('tone', 'scars')}; o['eyes'] = d.get('eyes', {}); h = o['hair'] = dict(d.get('hair', {})); o['clothes'] = d.get('clothes', [])
    if h.get('style') not in hair.STYLES: bad.append(f"no hairstyle {h.get('style')!r}: short instead"); h['style'] = 'short'
    for q in [o['skin'].get('tone', '#b98563')] + [o['eyes'].get(k, '#000000') for k in ('inner', 'outer', 'rim')] + [g[k] for g in o['clothes'] for k in ('colour', 'collar', 'belt') if k in g]:
        if not re.fullmatch('#[0-9a-fA-F]{6}', str(q)): raise SystemExit(f'not a colour: {q!r}')
    if h.get('beard') and not h.get('stubble'): h['stubble'] = .6  # a beard's skin is never bare
    if 'beard' in h and h['beard'] < .1: h['beard'] = None
    return o, bad
def main():
    A = sys.argv[1:]; opt = lambda n, d=None: A[A.index(n) + 1] if n in A else d; d, bad = check(json.load(open(A[0]))); d['name'] = opt('--name', d['name']); from person import OUT; W = os.path.join(os.path.dirname(OUT.rstrip('/')), 'wanted'); os.makedirs(W, exist_ok=True); f = f"{W}/{d['name']}.json"; json.dump(d, open(f, 'w'), indent=1); [print('note:', b) for b in bad]; run = lambda *a: subprocess.run([sys.executable, *a], cwd=HERE, check=True)
    run('person.py', f, *(['--fast'] if '--fast' in A else []))
    if '--stand' in A: run('pose.py', d['name'], d['name'] + '_stand')
    if '--game' in A: g = os.path.abspath(opt('--game')); [run('game.py', d['name'], g if i == 0 else f'{g[:-4]}_{i}.glb', '--lod', str(i)) for i in range(3)]
    print('built', d['name'])
if __name__ == '__main__': main()
