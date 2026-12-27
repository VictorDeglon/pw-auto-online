// The heights of the outer world's roads, worked out once for the whole county (tools/world/grades.mjs) and stored a tile at a time
// (assets/world/g/<i>_<j>.json.gz), so two tiles never disagree about a street and a bridge clears what it crosses wherever you come from.
//   readGrades(g, d, lens)   g: a tile's file, d: the tile, lens: its roads' lengths, own streets first and then the copies of the neighbours'
//                            -> { given: [heights evenly along each road, or null: worked out on the spot], levels: { road: [[from, to, layer, 'b', 't' or 'w']] } }, or null (made for another version of the tile)
const STEP = 3;
// a road's heights as stored: centimetres, evenly from end to end about 12 m apart: the first, the first step, then second differences. Drawn out to one every
// STEP metres along a curve through them (each point's slope that of its neighbours), so that a crest is round and not a row of flats
export function unpack(a, L) {
  const n = a.length, h = new Float64Array(n); let v = 0, s = 0; for (let i = 0; i < n; i++) { if (!i) v = a[0]; else { s = i === 1 ? a[1] : s + a[i]; v += s; } h[i] = v / 100; }
  if (n < 2) return Float32Array.of(h[0] || 0, h[0] || 0);
  const m = i => i === 0 ? (n > 2 ? (-3 * h[0] + 4 * h[1] - h[2]) / 2 : h[1] - h[0]) : i === n - 1 ? (n > 2 ? (3 * h[n - 1] - 4 * h[n - 2] + h[n - 3]) / 2 : h[n - 1] - h[n - 2]) : (h[i + 1] - h[i - 1]) / 2;
  const K = Math.max(1, Math.round(L / STEP)), P = new Float32Array(K + 1);
  for (let k = 0; k <= K; k++) { const x = k / K * (n - 1), i = Math.min(n - 2, Math.floor(x)), t = x - i, t2 = t * t, t3 = t2 * t; P[k] = h[i] * (2 * t3 - 3 * t2 + 1) + m(i) * (t3 - 2 * t2 + t) + h[i + 1] * (3 * t2 - 2 * t3) + m(i + 1) * (t3 - t2); }
  return P;
}
export function readGrades(g, d, lens) {
  const e = (d.e || []).length, x = (d.x || []).length; if (!g || g.v !== 1 || g.e.length !== e || g.x.length !== x) return null;
  const given = new Array(e + x).fill(null), levels = {}, put = (l, o) => { for (const [i, kind, layer] of l || []) levels[i + o] = [[0, 1e9, kind === 1 ? Math.max(1, layer) : Math.min(-1, layer), kind === 1 ? 'b' : 't']]; };
  g.e.forEach((a, i) => { if (a) given[i] = unpack(a, lens[i]); }); g.x.forEach((a, i) => { if (a) given[e + i] = unpack(a, lens[e + i]); });
  put(g.b, 0); put(g.bx, e); const more = (l, o) => { for (const [i, a, b, kind] of l || []) (levels[i + o] || (levels[i + o] = [])).push([lens[i + o] * a / 1000, lens[i + o] * b / 1000, 1, kind === 3 ? 'w' : 'b']); }; more(g.s, 0); more(g.sx, e); // (more: high above the land, on columns, or beside a lower road, between walls: 'w')
  return { given, levels };
}
