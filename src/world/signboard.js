// One sign by itself, hung on a building that is made when you come near (a garage, a gun shop, a car lot, a surf stand). The sign kit draws it (src/world/signkit.js),
// so its words are as sharp at two metres as at twenty, and it wears like every other sign. It costs a draw call, two where its letters stand off the board.
//   useSignKit(kit)                                     once, by index.html, when the kit is made; signs asked for before that wait for it
//   hang(THREE, { w, h, seed, age, cls, lit, gap, fonts, y0 }, (s, deep) => { s.plate(...); s.text(...); deep.text(..., { as: 'channel' }) })
//       -> a THREE.Group, the sign's middle at its origin, facing +z. It is filled in once its typefaces have come
//   hangAll(THREE, fonts, [[{ x, y, z, fx, fz, w, h, ... }, draw], ...])       many in one mesh; (x, y, z) their middles, (fx, fz) the way they face
//   nameBoard(THREE, { name, sub, w, h, bg, fg, face, look, seed, age })       a name and a line under it, on a board of one of four looks:
//       'cabinet' lit plastic, 'wood' routed and painted, 'enamel' painted steel, 'ply' painted by hand
import { TYPE } from './signtype.js';
import { CLS } from './signkit.js';
let KIT = null; const waiting = [];
export function useSignKit(kit) { KIT = kit; for (const j of waiting.splice(0)) put(j); }
function put({ g, fonts, list }) {
  const T = KIT.T, build = () => { const B = [KIT.builder(), KIT.builder()]; for (const [o, draw] of list) { const O = { z: 0, fx: 0, fz: 1, gap: 0.02, ...o, x: o.x || 0, y: (o.y || 0) - o.h / 2 }; draw(B[0].sign(O), B[1].sign(O)); } B.forEach((b, i) => { const m = KIT.mesh(b, { relief: !!i, name: 'sign' }); if (m) { m.castShadow = false; g.add(m); } }); g.updateMatrixWorld(true); };
  if (T.ready(fonts)) build(); else T.wait(fonts).then(build);
}
export function hangAll(THREE, fonts, list) { const g = new THREE.Group(), j = { g, fonts, list }; g.name = 'sign'; if (KIT) put(j); else waiting.push(j); return g; }
export const hang = (THREE, o, draw) => hangAll(THREE, o.fonts || ['slim'], [[o, draw]]);

const LOOKS = { // what it is made of, how old it is from and to, the face of its second line
  cabinet: { cls: CLS.plastic, age: [0.2, 0.6], lit: 1, small: 'geo' }, wood: { cls: CLS.wood, age: [0.35, 0.8], small: 'arvo' }, enamel: { cls: CLS.enamel, age: [0.35, 0.75], small: 'tall' }, ply: { cls: CLS.ply, age: [0.45, 0.9], small: 'brush' } };
export function nameBoard(THREE, { name, sub = '', w, h, bg, fg, face = 'poster', small = null, look = 'enamel', seed = 0.5, age = null }) {
  const L = LOOKS[look], u = ((seed % 1) + 1) % 1, sm = small || L.small, script = TYPE[face].script, ag = age ?? L.age[0] + (L.age[1] - L.age[0]) * u;
  return hang(THREE, { w, h, seed: u, age: ag, cls: L.cls, lit: L.lit || 0, bolts: look === 'cabinet' ? 0 : 2, fonts: [face, sm] }, s => {
    s.plate({ bg, line: fg, r: look === 'wood' ? 0.012 : 0.02, bi: h * 0.055, bw: look === 'ply' || look === 'cabinet' ? 0 : h * 0.018, back: false });
    const k = sub ? 1 : 1.25, as = look === 'wood' ? 'carve' : 'print', cap = h * (script ? 0.42 : 0.36) * k, y = sub ? h * 0.41 : h * 0.5 - cap / 2;
    s.text(name, { font: face, cap, y, max: w * 0.86, col: fg, as }); if (!sub) return;
    s.text(sub, { font: sm, cap: h * 0.115, y: h * 0.165, max: w * 0.8, col: fg, sp: 0.09 });
    const half = Math.min(w * 0.4, s.last.w / 2 + 0.12); if (look === 'wood' || look === 'enamel') for (const q of [-1, 1]) { const a = w / 2 + q * half, b = w / 2 + q * w * 0.43; if (Math.abs(b - a) > 0.12) s.plate({ bg: fg, r: 0, part: [Math.min(a, b), h * 0.215, Math.max(a, b), h * 0.215 + h * 0.014], layer: 2, back: false }); } }); // a rule either side of the second line
}
