// Lettering drawn on a canvas (labels, posters, screens, small prints), in the game's own faces and never the machine's: which to ask for, how to draw again once
// they have come, and the years on what is drawn so. Signs you read from the street are not drawn this way: src/world/signkit.js, src/world/signboard.js.
//   g.font = `600 24px ${FACE.sans}`       sans: plain print; cond: narrow; black: a headline; slab, serif: books and brass; type: a typewriter; hand: chalk and pen; marker: a felt tip
//   ink(g, w, h, draw, then)               draw(g, w, h) now; if a face it asked for was still on its way, all of it again when it is here, then then() (upload the texture)
//   facesIn(['600 20px Barlow', ...], again)   for a sheet drawn piece by piece: again() when they are in, if any was not
//   aged(g, w, h, { age, seed, on })       over what is drawn. on: 'steel' (rust from its corners), 'wood' (the paint lifts along the grain), 'paper', 'plastic' (yellows). age 0 to 1
export const FACE = { sans: 'Barlow, "Helvetica Neue", Arial, sans-serif', cond: '"Barlow Condensed", "Arial Narrow", sans-serif', black: '"Archivo Black", "Arial Black", sans-serif', slab: '"Roboto Slab", Rockwell, serif', serif: 'Lora, Georgia, serif', type: '"Courier Prime", "Courier New", monospace', hand: '"Caveat Brush", "Segoe Print", cursive', marker: '"Permanent Marker", "Marker Felt", cursive' };
const own = typeof CanvasRenderingContext2D === 'undefined' ? null : Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'font');
export function ink(g, w, h, draw, then) {
  const F = typeof document === 'undefined' ? null : document.fonts; if (!own || !F || !F.load || !F.check) { draw(g, w, h); return; }
  const asked = new Set(); Object.defineProperty(g, 'font', { configurable: true, get() { return own.get.call(this); }, set(v) { asked.add(String(v).replace(/[\d.]+px/, '20px')); own.set.call(this, v); } });
  try { draw(g, w, h); } finally { delete g.font; }
  const want = [...asked].filter(f => { try { return !F.check(f); } catch (e) { return false; } }); if (!want.length) return;
  Promise.all(want.map(f => F.load(f).catch(() => []))).then(L => { if (!L.some(l => l.length)) return; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); draw(g, w, h); if (then) then(); });
}
// again(): once, when the last of these faces is in; never, if they all were from the start
export function facesIn(list, again) {
  const F = typeof document === 'undefined' ? null : document.fonts; if (!F || !F.load || !F.check) return;
  const want = [...new Set(list)].filter(f => { try { return !F.check(f); } catch (e) { return false; } }); if (want.length) Promise.all(want.map(f => F.load(f).catch(() => []))).then(L => { if (L.some(l => l.length)) again(); });
}
export function aged(g, w, h, { age = 0.4, seed = 1, on = 'steel' } = {}) {
  let n = (Math.imul((seed * 7919 | 0) + 13, 2654435761) >>> 0) || 1; const r = () => { n ^= n << 13; n >>>= 0; n ^= n >>> 17; n ^= n << 5; n >>>= 0; return n / 4294967296; }, m = Math.min(w, h); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.shadowBlur = 0;
  const pale = on === 'plastic' ? '226,206,150' : on === 'paper' ? '218,198,148' : '220,212,196'; g.fillStyle = `rgba(${pale},${0.05 + 0.14 * age * age})`; g.fillRect(0, 0, w, h); // the sun, more here than there
  for (let i = 0; i < 7; i++) { const x = r() * w, y = r() * h, R = (0.3 + r() * 0.6) * Math.max(w, h) * 0.6, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(${pale},${0.16 * age * r()})`); q.addColorStop(1, `rgba(${pale},0)`); g.fillStyle = q; g.fillRect(0, 0, w, h); }
  const low = g.createLinearGradient(0, h, 0, h - Math.min(h, m * 0.6)); low.addColorStop(0, `rgba(104,82,56,${0.34 * age})`); low.addColorStop(1, 'rgba(104,82,56,0)'); g.fillStyle = low; g.fillRect(0, 0, w, h); // dust, low down
  if (on !== 'paper') for (let i = 0, k = w / m * 9 * age; i < k; i++) { const x = r() * w, l = h * (0.2 + r() * 0.7), q = g.createLinearGradient(0, 0, 0, l), b = m * (0.004 + r() * 0.012); q.addColorStop(0, `rgba(52,44,34,${0.05 + 0.15 * r() * age})`); q.addColorStop(1, 'rgba(52,44,34,0)'); g.fillStyle = q; g.fillRect(x, 0, b, l); } // what the rain has drawn down it
  if (on === 'steel') for (const [x, y] of [[0.03, 0.06], [0.97, 0.06], [0.03, 0.94], [0.97, 0.94]]) { if (r() > age * 1.3) continue; const X = x * w, Y = y * h, l = m * (0.1 + r() * 0.35) * age, b = m * 0.014, q = g.createLinearGradient(0, Y, 0, Y + l); q.addColorStop(0, `rgba(122,52,20,${0.75 * age})`); q.addColorStop(1, 'rgba(122,52,20,0)'); g.fillStyle = q; g.fillRect(X - b / 2, Y, b, l); g.beginPath(); g.arc(X, Y, m * 0.016, 0, 7); g.fillStyle = `rgba(96,42,18,${0.8 * age})`; g.fill(); }
  if (on === 'wood') for (let i = 0, k = w * h / 900 * age; i < k; i++) { g.fillStyle = `rgba(86,64,44,${(0.1 + r() * 0.5) * age})`; g.fillRect(r() * w, r() * h, m * (0.01 + r() * r() * 0.16), Math.max(1, m * 0.005)); }
  g.lineWidth = Math.max(0.7, m * 0.003); for (let i = 0; i < 10 * age; i++) { const x = r() * w, y = r() * h, a = r() * 6.28, l = m * (0.04 + r() * 0.2); g.strokeStyle = `rgba(214,208,196,${0.12 + 0.3 * r()})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  g.restore();
}
