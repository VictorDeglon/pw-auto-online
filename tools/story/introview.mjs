// The intro (src/story/intro.js) watched without the game: the real scene code in the real range, with the real people and guns, in a small page.
//   node tools/story/introview.mjs --out DIR [--w 960 --h 540] [--limit s] [--plain] step ...     the steps in order:
//     33 80.4 ...            a picture at each of those beats of the song (they must go up)
//     sheet[:N]              a picture of every shot, N of them each (1), put together on sheets
//     film:FILE.mp4[,FPS[,FROM,TO]]     the whole of it, or from one beat to another, with the song and the gunshots
//     cam:x,y,z,X,Y,Z[,FOV]       the last beat again, seen from x y z toward X Y Z (the room's own metres)
//     hits                   where each shot, cut and sound fell against the song's beats, in milliseconds
// The pictures are drawn by the page of rangeview.mjs, so they look as the game does on High without its grade. A minute for a sheet, about ten for the film on this machine's chip.
import { mkdirSync, readFileSync, writeFileSync } from 'fs'; import { join, resolve } from 'path'; import { spawn, spawnSync } from 'child_process'; import { openPage, importmap } from '../viewer.mjs';
const args = process.argv.slice(2), take = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; }, has = n => { const i = args.indexOf(n); return i >= 0 && !!args.splice(i, 1); };
const OUT = resolve(take('--out', 'build/intro')), w = +take('--w', 960), h = +take('--h', 540), limit = +take('--limit', 280), plain = has('--plain'); mkdirSync(OUT, { recursive: true });
const VIEW = { w, h, low: false, want: { in: true }, as: plain ? '' : 'loops,air,mirror,ambient' };
const V = await openPage(`<!doctype html><meta charset="utf8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Permanent+Marker&family=Barlow+Condensed:wght@500;600;700&family=Ultra&family=Yellowtail&family=Archivo+Black&display=block"><style>body{margin:0;overflow:hidden}:root{--night:#0b0c10;--night-rgb:11 12 16;--bone:#efe6d2;--bone-rgb:239 230 210;--ui:"Barlow Condensed";--display:Anton}#cineskip{display:none}</style>${importmap()}<script>window.VIEW = ${JSON.stringify(VIEW)}</script><script type="module" src="/tools/guns/rangeview.page.js"></script><script type="module" src="/tools/story/introview.page.js"></script>`, { w, h, limit });
for (let i = 0; i < 240 && !(await V.ev('!!(window.INTRO && INTRO.on)')); i++) await new Promise(r => setTimeout(r, 250)); V.log('the scene is set', JSON.stringify(await V.ev('INTRO.info')));
const pics = async (list, name) => { const files = []; for (const k of list) { const ms = await V.ev(`INTRO.to(${k})`), f = join(OUT, `b${String(k).replace('.', '_')}.jpg`); await V.shot(f); files.push([k, f]); if (!name) V.log('beat', k, ms, 'ms'); } if (!name) return;
  for (let s = 0, n = 0; s < files.length; s += 15, n++) spawnSync('python3', ['-c', `
import sys
from PIL import Image, ImageDraw
L=[a.split('=') for a in sys.argv[2:]]; W=640; H=round(W*${h}/${w}); im=Image.new('RGB',(W*3,H*((len(L)+2)//3)))
for i,(k,f) in enumerate(L):
    q=Image.open(f).resize((W,H)); d=ImageDraw.Draw(q); d.rectangle([0,0,52,16],fill=(0,0,0)); d.text((4,2),k,fill=(255,230,0)); im.paste(q,((i%3)*W,(i//3)*H))
im.save(sys.argv[1],quality=86)`, join(OUT, `${name}${n + 1}.jpg`), ...files.slice(s, s + 15).map(([k, f]) => k + '=' + f)], { stdio: 'inherit' }); V.log(name, files.length); };
let cams = 0, nums = []; const flush = async () => { if (nums.length) await pics(nums); nums = []; };
for (const a of args) { if (!isNaN(+a)) { nums.push(+a); continue; } await flush(); const [n, v = ''] = [a.split(':')[0], a.slice(a.indexOf(':') + 1)];
  if (n === 'cam') { await V.ev(`INTRO.cam(${v})`); const f = join(OUT, `cam${++cams}.jpg`); await V.shot(f); V.log(f, JSON.stringify(await V.ev('INTRO.who()'))); }
  else if (n === 'sheet') await pics(await V.ev(`INTRO.marks(${+v || 1})`), 'sheet');
  else if (n === 'hits') V.log(await V.ev('INTRO.hits()'));
  else if (n === 'film') { const [file, fps = 24, from = 0.55, to = 135] = v.split(','), t0 = Date.now(), mp4 = join(OUT, file), tmp = mp4 + '.silent.mp4', ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', fps, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p', tmp], { stdio: ['pipe', 'inherit', 'inherit'] }), T = await V.ev(`INTRO.span(${from}, ${to})`), N = Math.floor((T[1] - T[0]) * fps); const pic = join(OUT, 'frame.jpg');
    await V.ev(`INTRO.to(${from}, false)`); for (let i = 0; i < N; i++) { await V.ev(`INTRO.time(${T[0]} + ${i} / ${fps})`); await V.shot(pic); if (!ff.stdin.write(readFileSync(pic))) await new Promise(r => ff.stdin.once('drain', r)); if (i % 120 === 0) V.log('frame', i, 'of', N, Math.round((Date.now() - t0) / 1000) + ' s'); }
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); const wav = join(OUT, 'sound.wav'), n2 = await V.ev(`INTRO.mix(${T[0]}, ${T[1]})`), parts = []; for (let i = 0; i < n2; i++) parts.push(Buffer.from(await V.ev(`INTRO.wav(${i})`), 'base64')); writeFileSync(wav, Buffer.concat(parts));
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-i', wav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', mp4], { stdio: 'inherit' }); V.log('film', mp4, N, 'frames in', Math.round((Date.now() - t0) / 1000), 's'); }
}
await flush(); V.quit(0);
